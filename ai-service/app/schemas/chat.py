"""Request and response models for the chat API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

# Mirrors backend/services/aiService.js SUPPORTED_LOCALES so the AI service does not
# narrow languages the existing chatbot already offers. English and Tamil are the
# two guaranteed by tests.
SUPPORTED_LOCALES = {"ar", "de", "en", "es", "fr", "hi", "ms", "si", "ta", "zh"}
DEFAULT_LOCALE = "en"


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    conversation_id: str | None = Field(default=None, max_length=120)
    user_id: str | None = Field(default=None, max_length=120)
    locale: str = DEFAULT_LOCALE
    # The agent only needs the last few turns; the backend owns persistence.
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)
    # Forwarded Clerk token, used only for the protected itinerary endpoint.
    auth_token: str | None = Field(default=None, max_length=4096, repr=False)
    # Optional response style (e.g., "caveman" for terse answers).
    style: str | None = Field(default=None, max_length=32)

    @field_validator("message")
    @classmethod
    def _strip_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("message must not be blank")
        return cleaned

    @field_validator("locale")
    @classmethod
    def _normalise_locale(cls, value: str) -> str:
        candidate = (value or "").strip().lower()[:5]
        return candidate if candidate in SUPPORTED_LOCALES else DEFAULT_LOCALE


class Stay(BaseModel):
    """Exactly the keys backend/conciergeService.js sanitizeStay exposes to the chatbot."""

    roomId: str
    hotelId: str = ""
    hotelName: str = ""
    roomType: str = ""
    city: str = ""
    currency: str = "USD"
    pricePerNight: float = 0
    image: str = ""
    amenities: list[str] = Field(default_factory=list)


class ChatResponse(BaseModel):
    answer: str
    conversation_id: str | None = None
    language: str = DEFAULT_LOCALE
    source: Literal["ai", "fallback"] = "ai"
    stays: list[Stay] = Field(default_factory=list)
    suggested_actions: list[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    gemini_configured: bool
    model: str
    backend_url: str
    max_tool_calls: int
