"""PostgreSQL tests use a separately provisioned, restricted test role."""

import os
from dataclasses import dataclass
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Connection, Engine

from app.core.config import get_settings
from app.db.test_guard import validate_test_url, verify_test_connection


@dataclass
class IsolatedPostgres:
    engine: Engine
    connection: Connection
    config: Config

    def upgrade(self) -> None:
        verify_test_connection(
            self.connection,
            expected_user=self.config.attributes["test_identity"].user,
            expected_server_address=self.config.attributes["test_identity"].server_address,
            expected_server_port=self.config.attributes["test_identity"].server_port,
            expected=self.config.attributes["test_identity"],
            require_empty=True,
        )
        command.upgrade(self.config, "head")
        self.connection.commit()

    def downgrade(self) -> None:
        # Called only after the test removed its own rows. Never run in a finally block.
        identity = self.config.attributes["test_identity"]
        verify_test_connection(
            self.connection,
            expected_user=identity.user,
            expected_server_address=identity.server_address,
            expected_server_port=identity.server_port,
            expected=identity,
        )
        expected_tables = {
            "alembic_version",
            "regions",
            "places",
            "place_images",
            "trips",
            "trip_items",
            "favorites",
            "share_links",
        }
        if set(inspect(self.connection).get_table_names(schema="public")) != expected_tables:
            raise RuntimeError("Unexpected test database schema before downgrade")
        for table in expected_tables - {"alembic_version"}:
            if self.connection.scalar(text(f"SELECT count(*) FROM public.{table}")):
                raise RuntimeError("Test data remains; refusing destructive downgrade")
        command.downgrade(self.config, "base")
        self.connection.commit()
        identity = self.config.attributes["test_identity"]
        verify_test_connection(
            self.connection,
            expected_user=identity.user,
            expected_server_address=identity.server_address,
            expected_server_port=identity.server_port,
            expected=identity,
        )
        # Alembic leaves this metadata table after downgrade. It was absent at
        # fixture entry, so it is the sole table this test may remove.
        if inspect(self.connection).get_table_names(schema="public") != ["alembic_version"]:
            raise RuntimeError("Unexpected tables remain after test downgrade")
        if self.connection.scalar(text("SELECT count(*) FROM public.alembic_version")):
            raise RuntimeError("Unexpected Alembic revision remains")
        self.connection.execute(text("DROP TABLE public.alembic_version"))
        self.connection.commit()


@pytest.fixture
def isolated_postgres(monkeypatch):
    test_url = os.getenv("TEST_DATABASE_URL")
    expected_user = os.getenv("TEST_DB_EXPECTED_USER")
    expected_address = os.getenv("TEST_DB_EXPECTED_SERVER_ADDR")
    expected_port = os.getenv("TEST_DB_EXPECTED_SERVER_PORT")
    if test_url:
        try:
            validate_test_url(test_url, get_settings().database_url, expected_user or "")
        except (RuntimeError, ValueError) as error:
            pytest.fail(f"Unsafe PostgreSQL test configuration: {error}")
    if not all((test_url, expected_user, expected_address, expected_port)):
        if os.getenv("REQUIRE_POSTGRES_TESTS") == "1":
            pytest.fail("Dedicated PostgreSQL test identity is required")
        pytest.skip("Dedicated test role and explicit server identity are not configured")
    try:
        port = int(expected_port)
    except (RuntimeError, ValueError) as error:
        pytest.fail(f"Unsafe PostgreSQL test configuration: {error}")
    engine = create_engine(test_url)
    try:
        with engine.connect() as connection:
            identity = verify_test_connection(
                connection,
                expected_user=expected_user,
                expected_server_address=expected_address,
                expected_server_port=port,
            )
            connection.commit()
            acquired = connection.scalar(text("SELECT pg_try_advisory_lock(93268522)"))
            connection.commit()
            if not acquired:
                pytest.fail("Another PostgreSQL integration run owns this test database")
            try:
                verify_test_connection(
                    connection,
                    expected_user=expected_user,
                    expected_server_address=expected_address,
                    expected_server_port=port,
                    expected=identity,
                    require_empty=True,
                )
                connection.commit()
                root = Path(__file__).resolve().parents[1]
                config = Config(str(root / "alembic.ini"))
                config.set_main_option("script_location", str(root / "migrations"))
                config.attributes["connection"] = connection
                config.attributes["validated_connection"] = connection
                config.attributes["test_identity"] = identity
                monkeypatch.setenv("ROUNOVI_DB_TEST_MODE", "1")
                yield IsolatedPostgres(engine, connection, config)
            finally:
                connection.rollback()
                connection.scalar(text("SELECT pg_advisory_unlock(93268522)"))
                connection.commit()
    finally:
        engine.dispose()
