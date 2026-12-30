"""Security regression tests: service-key fail-closed and backend path-injection guard."""

import pytest
from fastapi import HTTPException

from app.config import settings as settings_module
from app.main import require_service_key
from app.services.backend_client import BackendClient
from app.utils.errors import BackendUnavailable


def _settings(monkeypatch, **env):
    # Explicit empty values override any real ai-service/.env on the developer machine.
    monkeypatch.setenv("AI_SERVICE_SECRET", "")
    monkeypatch.setenv("APP_ENV", "development")
    for key, value in env.items():
        monkeypatch.setenv(key, value)
    settings_module.get_settings.cache_clear()


def test_missing_secret_fails_closed_in_production(monkeypatch):
    _settings(monkeypatch, APP_ENV="production")
    with pytest.raises(HTTPException) as exc:
        require_service_key(None)
    assert exc.value.status_code == 503
    settings_module.get_settings.cache_clear()


def test_wrong_key_rejected_and_right_key_accepted(monkeypatch):
    _settings(monkeypatch, AI_SERVICE_SECRET="s3cret", APP_ENV="production")
    with pytest.raises(HTTPException) as exc:
        require_service_key("nope")
    assert exc.value.status_code == 401
    assert require_service_key("s3cret") is None
    settings_module.get_settings.cache_clear()


@pytest.mark.asyncio
@pytest.mark.parametrize("bad", ["../user", "abc/../../payments", "a?b=1", "id#frag", ""])
async def test_backend_client_rejects_path_injection(bad):
    client = BackendClient()
    with pytest.raises(BackendUnavailable):
        await client.get_hotel(bad)
    with pytest.raises(BackendUnavailable):
        await client.get_booking_status(booking_id=bad, token="t")
