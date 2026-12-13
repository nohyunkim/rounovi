from collections.abc import Iterator
from functools import lru_cache

from fastapi import HTTPException, status
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, Engine, make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


class DatabaseNotConfigured(Exception):
    """No PostgreSQL connection URL was provided."""


def psycopg_url(database_url: str) -> URL:
    """Use the installed psycopg 3 dialect for standard PostgreSQL URLs."""
    url = make_url(database_url)
    if url.drivername not in {"postgres", "postgresql", "postgresql+psycopg"}:
        raise ValueError("DATABASE_URL must be a PostgreSQL URL")
    return url.set(drivername="postgresql+psycopg")


@lru_cache
def get_engine() -> Engine:
    database_url = get_settings().database_url
    if not database_url:
        raise DatabaseNotConfigured
    # Engine construction is lazy: the process health route never opens a DB connection.
    return create_engine(psycopg_url(database_url), pool_pre_ping=True)


def get_db() -> Iterator[Session]:
    try:
        session_factory = sessionmaker(bind=get_engine(), expire_on_commit=False)
        with session_factory() as session:
            try:
                yield session
            except SQLAlchemyError as error:
                session.rollback()
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Database unavailable",
                ) from error
    except (DatabaseNotConfigured, SQLAlchemyError, ValueError) as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from error
