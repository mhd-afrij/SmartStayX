"""Health and shared-secret checks. No network, no Gemini key required."""

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.main import app


@pytest.fixture(autouse=True)
def _clear_settings():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_health_reports_degraded_without_a_key(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["gemini_configured"] is False
    assert body["model"] == "gemini-3.5-flash"


def test_health_reports_ok_when_configured(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash")
    get_settings.cache_clear()

    with TestClient(app) as client:
        response = client.get("/health")

    assert response.json()["status"] == "ok"


def test_ping_rejects_a_wrong_service_key(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_SECRET", "top-secret")
    get_settings.cache_clear()

    with TestClient(app) as client:
        assert client.get("/api/v1/ping").status_code == 401
        assert client.get("/api/v1/ping", headers={"X-AI-Service-Key": "nope"}).status_code == 401
        assert client.get("/api/v1/ping", headers={"X-AI-Service-Key": "top-secret"}).status_code == 200


def test_ping_is_open_when_no_secret_is_configured(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_SECRET", "")
    get_settings.cache_clear()

    with TestClient(app) as client:
        assert client.get("/api/v1/ping").status_code == 200


def test_settings_reject_an_out_of_range_temperature(monkeypatch):
    monkeypatch.setenv("GEMINI_TEMPERATURE", "9")
    get_settings.cache_clear()

    with pytest.raises(Exception):
        get_settings()
