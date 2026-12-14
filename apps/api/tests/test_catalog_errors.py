from fastapi.testclient import TestClient

from app.main import app
from app.services.tour_api import TourApiClient, TourApiError


def test_unhandled_catalog_failure_keeps_cors_and_hides_exception(monkeypatch, caplog) -> None:
    async def broken_fetch(self, operation: str, **params):
        raise RuntimeError("private diagnostic marker")

    monkeypatch.setattr(TourApiClient, "fetch", broken_fetch)
    response = TestClient(app, raise_server_exceptions=False).get(
        "/api/v1/places", headers={"Origin": "http://localhost:5173"}
    )
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert response.json() == {
        "code": "internal_error", "detail": "Service is temporarily unavailable"
    }
    assert "private diagnostic marker" not in response.text
    assert "private diagnostic marker" not in caplog.text


def test_tour_api_failure_keeps_its_status_and_cors(monkeypatch) -> None:
    async def unavailable_fetch(self, operation: str, **params):
        raise TourApiError("upstream")

    monkeypatch.setattr(TourApiClient, "fetch", unavailable_fetch)
    response = TestClient(app).get(
        "/api/v1/events", headers={"Origin": "http://localhost:5173"}
    )
    assert response.status_code == 502
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert response.json()["code"] == "upstream"
