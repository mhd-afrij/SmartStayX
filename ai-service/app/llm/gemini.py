"""Gemini chat model factory.

The Gemini key never leaves this service: the browser calls Express, and Express
calls this service. Nothing here is imported by the frontend.
"""

from __future__ import annotations

import logging
import random
import time

from langchain_google_genai import ChatGoogleGenerativeAI

from app.config.settings import Settings, get_settings
from app.utils.errors import ConfigError, map_llm_error

logger = logging.getLogger("smartstayx.ai.gemini")

# Bounded retries with exponential backoff + jitter for transient upstream
# failures (503 high demand, 504 deadline, 429 rate limit, network blips).
# Never retry auth or validation errors; those are not transient.
MAX_LLM_RETRIES = 2
RETRY_BACKOFF_SECONDS = 2.0
RETRY_BACKOFF_CAP_SECONDS = 8.0


def _is_transient_llm_error(exc: Exception) -> bool:
    text = f"{type(exc).__name__} {exc}".lower()
    return any(
        token in text
        for token in ("503", "504", "429", "rate limit", "timeout", "deadline", "connection", "unavailable")
    )


def _backoff_seconds(attempt: int) -> float:
    base = RETRY_BACKOFF_SECONDS * (2**attempt)
    return min(base, RETRY_BACKOFF_CAP_SECONDS) * (0.5 + random.random())


def build_chat_model(settings: Settings | None = None) -> ChatGoogleGenerativeAI:
    settings = settings or get_settings()
    if not settings.gemini_configured:
        raise ConfigError(
            "The AI assistant is not configured yet. Please try again later or contact support.",
        )
    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        api_key=settings.gemini_api_key,
        temperature=settings.gemini_temperature,
        max_output_tokens=settings.gemini_max_output_tokens,
        timeout=settings.request_timeout,
        # The service layer applies its own bounded retry policy for transient errors.
        max_retries=0,
    )


async def ask_gemini(prompt: str, *, model: ChatGoogleGenerativeAI | None = None) -> str:
    """One plain completion, no tools. Used by phase-1 smoke checks and tests.

    Transient provider failures are retried up to MAX_LLM_RETRIES times with
    exponential backoff plus jitter; anything else fails fast to the friendly
    mapped error. Retry attempts and latency are logged server-side only.
    """
    model = model or build_chat_model()
    started = time.monotonic()
    last_exc: Exception | None = None
    for attempt in range(MAX_LLM_RETRIES + 1):
        try:
            response = await model.ainvoke(prompt)
            elapsed = round(time.monotonic() - started, 2)
            text = response.text() if hasattr(response, "text") else str(response.content)
            return (text or "").strip()
        except Exception as exc:  # noqa: BLE001 - translated to a safe message below
            last_exc = exc
            elapsed = round(time.monotonic() - started, 2)
            logger.warning(
                "gemini call failed attempt=%d/%d elapsed_s=%.2f error=%s: %s",
                attempt + 1,
                MAX_LLM_RETRIES + 1,
                elapsed,
                type(exc).__name__,
                str(exc)[:200],
            )
            if attempt >= MAX_LLM_RETRIES or not _is_transient_llm_error(exc):
                raise map_llm_error(exc) from exc
            time.sleep(_backoff_seconds(attempt))
    raise map_llm_error(last_exc)  # pragma: no cover - loop always raises or returns
