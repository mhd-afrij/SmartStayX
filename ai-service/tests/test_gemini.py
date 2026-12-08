"""Gemini LLM retry behaviour with mocked responses. No network required."""

from __future__ import annotations

import pytest

from app.llm import gemini as gemini_module
from app.llm.gemini import MAX_LLM_RETRIES, RETRY_BACKOFF_SECONDS, RETRY_BACKOFF_CAP_SECONDS, _backoff_seconds, ask_gemini
from app.utils.errors import GeminiUnavailable


class _FakeResponse:
    def text(self) -> str:
        return "Hello from Gemini!"


class _FakeModel:
    def __init__(self, behavior):
        self.behavior = behavior
        self.calls = 0

    async def ainvoke(self, prompt):
        self.calls += 1
        result = self.behavior(self.calls)
        if isinstance(result, Exception):
            raise result
        return _FakeResponse()


async def test_ask_gemini_returns_the_model_text():
    model = _FakeModel(lambda call: _FakeResponse())

    assert await ask_gemini("hi", model=model) == "Hello from Gemini!"
    assert model.calls == 1


async def test_ask_gemini_retries_transient_errors_with_backoff(monkeypatch):
    transient = RuntimeError("503 UNAVAILABLE. high demand")
    model = _FakeModel(lambda call: transient if call == 1 else _FakeResponse())
    sleeps: list[float] = []
    monkeypatch.setattr(gemini_module.time, "sleep", lambda seconds: sleeps.append(seconds))

    assert await ask_gemini("hi", model=model) == "Hello from Gemini!"
    assert model.calls == 2
    assert len(sleeps) == 1
    # Exponential backoff with jitter stays within the capped base backoff window.
    assert RETRY_BACKOFF_SECONDS * 0.5 <= sleeps[0] <= RETRY_BACKOFF_CAP_SECONDS * 1.5


def test_backoff_is_exponential_and_capped():
    b0 = _backoff_seconds(0)
    assert RETRY_BACKOFF_SECONDS * 0.5 <= b0 <= RETRY_BACKOFF_SECONDS * 1.5
    b1 = _backoff_seconds(1)
    assert RETRY_BACKOFF_SECONDS * 2 * 0.5 <= b1 <= RETRY_BACKOFF_SECONDS * 2 * 1.5
    # attempt 10 -> base capped at RETRY_BACKOFF_CAP_SECONDS, then jittered.
    b10 = _backoff_seconds(10)
    assert RETRY_BACKOFF_SECONDS * 0.5 <= b10 <= RETRY_BACKOFF_CAP_SECONDS * 1.5


async def test_ask_gemini_does_not_retry_non_transient_errors():
    model = _FakeModel(lambda call: RuntimeError("API key not valid") if call == 1 else _FakeResponse())

    with pytest.raises(GeminiUnavailable) as excinfo:
        await ask_gemini("hi", model=model)

    assert "not configured" in excinfo.value.user_message.lower()
    assert model.calls == 1


async def test_ask_gemini_gives_up_after_max_retries():
    model = _FakeModel(lambda call: RuntimeError("504 DEADLINE_EXCEEDED. deadline expired"))

    with pytest.raises(GeminiUnavailable) as excinfo:
        await ask_gemini("hi", model=model)

    assert "too long" in excinfo.value.user_message.lower()
    assert model.calls == MAX_LLM_RETRIES + 1
