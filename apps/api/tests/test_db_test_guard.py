"""Guard checks that never open a database connection."""

from contextlib import nullcontext
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace

import pytest
import sqlalchemy
from alembic import context
from sqlalchemy.engine import make_url

from app.db import test_guard

APP = "postgresql+psycopg://app:example@localhost:5433/rounovi_dev"
TEST = "postgresql+psycopg://test_role:example@localhost:5434/rounovi_test"
IDENTITY = test_guard.TestDbIdentity("rounovi_test", "test_role", "10.0.0.2", 5432)


class Result:
    def __init__(self, value):
        self.value = value

    def one(self):
        return self.value


class FakeConnection:
    closed = False

    def __init__(self, identity=IDENTITY, tables=(), dev_access=False, privileged=False):
        self.engine = SimpleNamespace(url=make_url(TEST))
        self.identity = identity
        self.tables = tables
        self.dev_access = dev_access
        self.privileged = privileged
        self.calls = 0

    def execute(self, statement):
        self.calls += 1
        sql = str(statement)
        if "current_database()" in sql:
            return Result(tuple(self.identity.__dict__.values()))
        if "pg_roles" in sql:
            return Result((self.privileged, False, False, True))
        raise AssertionError("Unexpected SQL")

    def scalar(self, statement):
        self.calls += 1
        if "rounovi_dev" in str(statement):
            return self.dev_access
        assert "pg_class" in str(statement)
        return bool(self.tables)


def verify(connection, **kwargs):
    return test_guard.verify_test_connection(
        connection,
        expected_user="test_role",
        expected_server_address="10.0.0.2",
        expected_server_port=5432,
        **kwargs,
    )


def test_development_url_and_wrong_database_are_rejected_before_connect():
    for url in (
        APP,
        TEST.replace("rounovi_test", "some_test"),
        TEST.replace("test_role", "app"),
        TEST.replace("5434", "5433"),
    ):
        with pytest.raises(RuntimeError):
            test_guard.validate_test_url(url, APP, "test_role")
    test_guard.validate_test_url(TEST, APP, "test_role")


def test_live_database_server_port_and_role_must_match():
    for altered in (
        test_guard.TestDbIdentity("rounovi_dev", "test_role", "10.0.0.2", 5432),
        test_guard.TestDbIdentity("rounovi_test", "app", "10.0.0.2", 5432),
        test_guard.TestDbIdentity("rounovi_test", "test_role", "10.0.0.3", 5432),
        test_guard.TestDbIdentity("rounovi_test", "test_role", "10.0.0.2", 5433),
    ):
        with pytest.raises(RuntimeError):
            verify(FakeConnection(identity=altered))


def test_test_role_must_not_reach_development_database():
    with pytest.raises(RuntimeError, match="can connect"):
        verify(FakeConnection(dev_access=True))
    with pytest.raises(RuntimeError, match="privileged"):
        verify(FakeConnection(privileged=True))


def test_existing_tables_block_destructive_test():
    with pytest.raises(RuntimeError, match="empty"):
        verify(FakeConnection(tables=("places",)), require_empty=True)


def test_different_alembic_connection_aborts_without_query():
    validated = FakeConnection()
    other = FakeConnection()
    config = SimpleNamespace(
        attributes={
            "validated_connection": validated,
            "connection": other,
            "test_identity": IDENTITY,
        }
    )
    with pytest.raises(RuntimeError, match="exact prevalidated"):
        test_guard.require_bound_connection(config, other)
    assert validated.calls == other.calls == 0


def test_exception_path_does_not_open_development_connection(monkeypatch):
    calls = []
    monkeypatch.setattr(
        test_guard,
        "read_identity",
        lambda connection: (
            calls.append(connection)
            or test_guard.TestDbIdentity("rounovi_dev", "test_role", "10.0.0.2", 5432)
        ),
    )
    with pytest.raises(RuntimeError):
        verify(FakeConnection())
    assert len(calls) == 1


def test_alembic_uses_only_the_prevalidated_connection(monkeypatch):
    connection = FakeConnection()
    config = SimpleNamespace(
        config_file_name=None,
        attributes={
            "connection": connection,
            "validated_connection": connection,
            "test_identity": IDENTITY,
        },
    )
    used = []
    monkeypatch.setenv("ROUNOVI_DB_TEST_MODE", "1")
    monkeypatch.setattr(context, "config", config, raising=False)
    monkeypatch.setattr(context, "is_offline_mode", lambda: False)
    monkeypatch.setattr(context, "configure", lambda **kwargs: used.append(kwargs["connection"]))
    monkeypatch.setattr(context, "begin_transaction", nullcontext)
    monkeypatch.setattr(context, "run_migrations", lambda: None)
    monkeypatch.setattr(
        sqlalchemy,
        "create_engine",
        lambda *_args, **_kwargs: pytest.fail("Alembic tried to open an unverified connection"),
    )
    run_path(str(Path(__file__).resolve().parents[1] / "migrations" / "env.py"))
    assert used == [connection]


def test_alembic_test_mode_never_falls_back_to_database_url(monkeypatch):
    config = SimpleNamespace(config_file_name=None, attributes={})
    monkeypatch.setenv("ROUNOVI_DB_TEST_MODE", "1")
    monkeypatch.setattr(context, "config", config, raising=False)
    monkeypatch.setattr(context, "is_offline_mode", lambda: False)
    monkeypatch.setattr(
        sqlalchemy,
        "create_engine",
        lambda *_args, **_kwargs: pytest.fail("An unverified database connection was attempted"),
    )
    with pytest.raises(RuntimeError, match="verified Connection"):
        run_path(str(Path(__file__).resolve().parents[1] / "migrations" / "env.py"))


def test_qa_mode_requires_qa_database_on_same_connection(monkeypatch):
    connection = FakeConnection(
        identity=test_guard.TestDbIdentity("rounovi_qa", "test_role", "10.0.0.2", 5432)
    )
    config = SimpleNamespace(
        config_file_name=None,
        attributes={
            "connection": connection,
            "validated_connection": connection,
            "test_identity": connection.identity,
        },
    )
    used = []
    monkeypatch.delenv("ROUNOVI_DB_TEST_MODE", raising=False)
    monkeypatch.setenv("ROUNOVI_DB_QA_MODE", "1")
    monkeypatch.setattr(context, "config", config, raising=False)
    monkeypatch.setattr(context, "is_offline_mode", lambda: False)
    monkeypatch.setattr(context, "configure", lambda **kwargs: used.append(kwargs["connection"]))
    monkeypatch.setattr(context, "begin_transaction", nullcontext)
    monkeypatch.setattr(context, "run_migrations", lambda: None)
    monkeypatch.setattr(
        sqlalchemy,
        "create_engine",
        lambda *_args, **_kwargs: pytest.fail("QA migration attempted an unverified connection"),
    )
    run_path(str(Path(__file__).resolve().parents[1] / "migrations" / "env.py"))
    assert used == [connection]
