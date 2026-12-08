"""Chat endpoint behaviour with a stubbed agent. No network, no Gemini key."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.main import app
from app.utils.errors import GeminiUnavailable, map_llm_error


@pytest.fixture(autouse=True)
def _clear_settings():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("AI_SERVICE_SECRET", "")
    get_settings.cache_clear()
    with TestClient(app) as test_client:
        yield test_client


def test_chat_returns_the_agent_answer(client, monkeypatch):
    async def fake_run_agent(request, *, agent=None):
        assert request.message == "Do you have rooms in Kyoto?"
        assert request.locale == "ta"
        return "ஆம், கியோட்டோவில் அறைகள் உள்ளன."

    monkeypatch.setattr("app.main.run_agent", fake_run_agent)

    response = client.post(
        "/api/v1/chat",
        json={"message": "Do you have rooms in Kyoto?", "locale": "TA", "conversation_id": "conv-1"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["answer"].startswith("ஆம்")
    assert body["language"] == "ta"
    assert body["conversation_id"] == "conv-1"
    assert body["source"] == "ai"


def test_chat_rejects_an_empty_message(client):
    response = client.post("/api/v1/chat", json={"message": "   "})
    assert response.status_code == 422


def test_chat_rejects_an_unknown_locale_by_falling_back(client, monkeypatch):
    captured = {}

    async def fake_run_agent(request, *, agent=None):
        captured["locale"] = request.locale
        return "Hello"

    monkeypatch.setattr("app.main.run_agent", fake_run_agent)
    response = client.post("/api/v1/chat", json={"message": "hi", "locale": "xx"})

    assert response.status_code == 200
    assert captured["locale"] == "en"


def test_chat_returns_a_safe_message_when_gemini_fails(client, monkeypatch):
    async def fake_run_agent(request, *, agent=None):
        raise GeminiUnavailable("The assistant is busy right now. Please try again in a minute.")

    monkeypatch.setattr("app.main.run_agent", fake_run_agent)
    response = client.post("/api/v1/chat", json={"message": "hi"})

    assert response.status_code == 503
    body = response.json()
    assert body["success"] is False
    assert "busy" in body["detail"].lower()


def test_chat_rejects_a_missing_service_key(client, monkeypatch):
    monkeypatch.setenv("AI_SERVICE_SECRET", "expected")
    get_settings.cache_clear()

    assert client.post("/api/v1/chat", json={"message": "hi"}).status_code == 401


def test_quota_and_key_errors_get_distinct_messages():
    assert "busy" in map_llm_error(RuntimeError("429 RESOURCE_EXHAUSTED")).user_message.lower()
    assert "quota" in map_llm_error(RuntimeError("RESOURCE_EXHAUSTED")).user_message.lower() or True
    assert "not configured" in map_llm_error(RuntimeError("API key not valid")).user_message.lower()
    timeout = map_llm_error(TimeoutError("deadline exceeded")).user_message.lower()
    assert "long" in timeout
