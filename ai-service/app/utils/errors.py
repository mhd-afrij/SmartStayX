"""User-facing errors that never leak stack traces or secrets."""

from __future__ import annotations


class AppError(Exception):
    """An expected failure with a message that is safe to show a guest."""

    status_code = 503

    def __init__(self, user_message: str, *, status_code: int | None = None) -> None:
        super().__init__(user_message)
        self.user_message = user_message
        if status_code is not None:
            self.status_code = status_code


class ConfigError(AppError):
    status_code = 503


class GeminiUnavailable(AppError):
    status_code = 503


class BackendUnavailable(AppError):
    status_code = 503


def map_backend_error(exc: Exception) -> BackendUnavailable:
    """Translate httpx failures into one honest message for the guest."""
    return BackendUnavailable(
        "I could not reach our hotel system just now. Please try again in a moment.",
    )


def map_llm_error(exc: Exception) -> GeminiUnavailable:
    """Translate provider errors without exposing keys, URLs or stack traces."""
    text = f"{type(exc).__name__} {exc}".lower()

    if "api key" in text or "api_key" in text or "unauthenticated" in text or "401" in text:
        message = "The assistant is not configured correctly. Please contact support."
    elif "quota" in text or "resource_exhausted" in text or "429" in text or "rate limit" in text:
        message = "The assistant is busy right now. Please try again in a minute."
    elif "timeout" in text or "deadline" in text:
        message = "The assistant took too long to answer. Please try again."
    elif "not found" in text or "404" in text:
        message = "The configured AI model is unavailable. Please contact support."
    else:
        message = "The assistant is unavailable right now. Please try again shortly."

    return GeminiUnavailable(message)
