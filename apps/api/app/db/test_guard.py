"""Fail-closed boundary for destructive PostgreSQL integration tests.

This module is never used for ordinary application migrations. Tests must pass
the same verified Connection to Alembic for both upgrade and downgrade.
"""

from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.engine import Connection, make_url


@dataclass(frozen=True)
class TestDbIdentity:
    database: str
    user: str
    server_address: str
    server_port: int


def validate_test_url(test_url: str, application_url: str | None, expected_user: str) -> None:
    url = make_url(test_url)
    if url.drivername != "postgresql+psycopg" or url.database != "rounovi_test":
        raise RuntimeError("Integration tests require the exact rounovi_test PostgreSQL DB")
    if not url.username or url.username != expected_user:
        raise RuntimeError("Integration tests require the configured test-only user")
    if not url.host or not url.port:
        raise RuntimeError("Integration tests require an explicit host and port")
    if application_url:
        app = make_url(application_url)
        if url.username == app.username:
            raise RuntimeError("The test role must differ from the application role")
        if (url.host, url.port) == (app.host, app.port):
            raise RuntimeError(
                "The test PostgreSQL instance must differ from the application instance"
            )


def read_identity(connection: Connection) -> TestDbIdentity:
    row = connection.execute(
        text(
            "SELECT current_database(), current_user, host(inet_server_addr()), inet_server_port()"
        )
    ).one()
    if row[2] is None or row[3] is None:
        raise RuntimeError("A TCP PostgreSQL connection is required")
    return TestDbIdentity(row[0], row[1], row[2], row[3])


def verify_test_connection(
    connection: Connection,
    *,
    expected_user: str,
    expected_server_address: str,
    expected_server_port: int,
    expected_database: str = "rounovi_test",
    expected: TestDbIdentity | None = None,
    require_empty: bool = False,
) -> TestDbIdentity:
    if connection.closed or not connection.engine.url.drivername == "postgresql+psycopg":
        raise RuntimeError("An open psycopg Connection is required")
    actual = read_identity(connection)
    if expected_database not in {"rounovi_test", "rounovi_qa"}:
        raise RuntimeError("Only isolated test and QA databases are permitted")
    required = TestDbIdentity(
        expected_database, expected_user, expected_server_address, expected_server_port
    )
    if actual != required or (expected is not None and actual != expected):
        raise RuntimeError("The live PostgreSQL connection identity does not match the test DB")
    role = connection.execute(
        text(
            "SELECT rolsuper, rolcreatedb, rolcreaterole, session_user = current_user "
            "FROM pg_roles WHERE rolname = current_user"
        )
    ).one()
    if any(role[:3]) or not role[3]:
        raise RuntimeError("The test login must not be privileged or switch roles")
    dev_access = connection.scalar(
        text(
            "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'rounovi_dev' "
            "AND has_database_privilege(current_user, oid, 'CONNECT'))"
        )
    )
    if dev_access:
        raise RuntimeError("The test role can connect to rounovi_dev")
    if require_empty:
        existing_objects = connection.scalar(
            text(
                "SELECT EXISTS (SELECT 1 FROM pg_class AS c "
                "JOIN pg_namespace AS n ON n.oid = c.relnamespace "
                "WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname <> 'information_schema' "
                "AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S'))"
            )
        )
        if existing_objects:
            raise RuntimeError("Destructive tests require an empty dedicated database")
    return actual


def require_bound_connection(
    config, connection: Connection, *, expected_database: str = "rounovi_test"
) -> TestDbIdentity:
    """Called inside Alembic before any migration statement is issued."""
    bound = config.attributes.get("validated_connection")
    if bound is not connection or config.attributes.get("connection") is not connection:
        raise RuntimeError("Alembic must use the exact prevalidated Connection")
    identity = config.attributes.get("test_identity")
    if not isinstance(identity, TestDbIdentity):
        raise RuntimeError("Missing verified test DB identity")
    return verify_test_connection(
        connection,
        expected_user=identity.user,
        expected_server_address=identity.server_address,
        expected_server_port=identity.server_port,
        expected_database=expected_database,
        expected=identity,
    )
