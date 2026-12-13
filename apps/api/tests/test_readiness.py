import subprocess
import sys
from pathlib import Path
from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.api.v1 import readiness
from app.db.session import DatabaseNotConfigured
from app.main import app

client = TestClient(app)


def test_ready_does_not_change_process_health_when_database_is_missing(monkeypatch) -> None:
    def unavailable() -> None:
        raise DatabaseNotConfigured

    monkeypatch.setattr(readiness, "get_engine", unavailable)

    assert client.get("/api/v1/health").status_code == 200
    response = client.get("/api/v1/ready")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}


def test_ready_handles_database_connection_failure_without_leaking_details(
    monkeypatch, caplog
) -> None:
    engine = MagicMock()
    engine.connect.side_effect = OperationalError("SELECT 1", {}, Exception("private detail"))
    monkeypatch.setattr(readiness, "get_engine", lambda: engine)

    response = client.get("/api/v1/ready")
    assert response.status_code == 503
    assert "private detail" not in response.text
    assert "OperationalError" in caplog.text
    assert "private detail" not in caplog.text


def test_ready_returns_success_when_database_responds(monkeypatch) -> None:
    engine = MagicMock()
    monkeypatch.setattr(readiness, "get_engine", lambda: engine)

    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}
    engine.connect.return_value.__enter__.return_value.execute.assert_called_once()
    statement = engine.connect.return_value.__enter__.return_value.execute.call_args.args[0]
    assert str(statement) == "SELECT 1"


def test_alembic_logging_keeps_readiness_warning_visible() -> None:
    script = """
import logging
import os
import runpy
from alembic import context
from types import SimpleNamespace

logger = logging.getLogger('app.api.v1.readiness')
context.config = SimpleNamespace(config_file_name='alembic.ini')
context.is_offline_mode = lambda: True
os.environ['ROUNOVI_DB_TEST_MODE'] = '1'
try:
    runpy.run_path('migrations/env.py')
except RuntimeError as error:
    if 'Offline migrations are forbidden' not in str(error):
        raise
else:
    raise AssertionError('Isolated offline migration unexpectedly continued')
assert not logger.disabled
logger.warning('Database readiness failed: OperationalError')
"""
    result = subprocess.run(
        [sys.executable, "-c", script],
        cwd=Path(__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "Database readiness failed: OperationalError" in result.stderr
