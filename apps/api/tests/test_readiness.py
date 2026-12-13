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
