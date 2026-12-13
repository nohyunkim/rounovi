import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings
from app.db import models  # noqa: F401 - registers the ORM tables
from app.db.base import Base
from app.db.test_guard import require_bound_connection

config = context.config
if config.config_file_name:
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def database_url() -> str:
    url = get_settings().database_url
    if not url:
        raise RuntimeError("DATABASE_URL is required for Alembic migrations")
    return url


def run_migrations_offline() -> None:
    if os.getenv("ROUNOVI_DB_TEST_MODE") == "1" or os.getenv("ROUNOVI_DB_QA_MODE") == "1":
        raise RuntimeError("Offline migrations are forbidden in isolated DB mode")
    context.configure(
        url=database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    provided = config.attributes.get("connection")
    test_mode = os.getenv("ROUNOVI_DB_TEST_MODE") == "1"
    qa_mode = os.getenv("ROUNOVI_DB_QA_MODE") == "1"
    if test_mode and qa_mode:
        raise RuntimeError("Conflicting isolated DB modes")
    if provided is not None:
        if not (test_mode or qa_mode):
            raise RuntimeError("An injected Connection requires isolated DB mode")
        require_bound_connection(
            config, provided, expected_database="rounovi_qa" if qa_mode else "rounovi_test"
        )
        context.configure(connection=provided, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
        return
    if test_mode or qa_mode:
        raise RuntimeError("DB test migrations require a verified Connection")
    engine = create_engine(database_url(), poolclass=NullPool)
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=target_metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
