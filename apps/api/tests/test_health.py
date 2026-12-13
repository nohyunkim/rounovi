import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import app

client = TestClient(app)


def test_health_returns_process_status() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "rounovi-api"}


def test_openapi_contains_health_endpoint() -> None:
    response = client.get("/openapi.json")
    assert response.status_code == 200
    assert "/api/v1/health" in response.json()["paths"]


def test_allowed_local_origin() -> None:
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_default_cors_supports_both_local_browser_origins() -> None:
    settings = Settings(_env_file=None)
    assert settings.allowed_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]


def production_settings(origin: str) -> Settings:
    return Settings(
        environment="production",
        cors_origins=origin,
        database_url="postgresql+psycopg://test:example@db.invalid/rounovi",
        tour_api_service_key="test-key",
        supabase_url="https://test.supabase.co",
        _env_file=None,
    )


@pytest.mark.parametrize("origin", ["*", "http://localhost:5173", "https://example.com/path"])
def test_production_cors_rejects_wildcards_http_and_paths(origin: str) -> None:
    with pytest.raises(ValueError):
        production_settings(origin).allowed_origins


def test_production_cors_accepts_exact_https_origin() -> None:
    settings = production_settings("https://travel.example")
    assert settings.allowed_origins == ["https://travel.example"]


def test_production_settings_fail_without_required_integrations() -> None:
    with pytest.raises(ValueError, match="Missing production settings"):
        Settings(environment="production", cors_origins="https://travel.example", _env_file=None)


def test_other_origin_is_not_allowed() -> None:
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://unknown.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers
