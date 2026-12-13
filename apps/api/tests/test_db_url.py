import pytest
from sqlalchemy import create_engine

from app.db.session import psycopg_url


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_standard_postgres_urls_use_psycopg_without_losing_connection_options(scheme: str) -> None:
    url = psycopg_url(
        f"{scheme}://example:private@db.example:5432/rounovi?sslmode=require&connect_timeout=5"
    )
    assert url.drivername == "postgresql+psycopg"
    assert url.username == "example"
    assert url.password == "private"
    assert url.host == "db.example"
    assert url.port == 5432
    assert url.database == "rounovi"
    assert url.query["sslmode"] == "require"
    assert url.query["connect_timeout"] == "5"


@pytest.mark.parametrize("scheme", ["sqlite", "postgresql+psycopg2"])
def test_non_psycopg_database_urls_are_rejected(scheme: str) -> None:
    with pytest.raises(ValueError, match="PostgreSQL URL"):
        psycopg_url(f"{scheme}://example:private@db.example/rounovi")


def test_encoded_password_is_preserved_when_scheme_changes() -> None:
    url = psycopg_url("postgresql://example:private%40value@db.example/rounovi")
    assert url.password == "private@value"


def test_normalized_url_constructs_psycopg_engine_without_connecting() -> None:
    engine = create_engine(psycopg_url("postgresql://example:private@db.invalid/rounovi"))
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg"
    finally:
        engine.dispose()
