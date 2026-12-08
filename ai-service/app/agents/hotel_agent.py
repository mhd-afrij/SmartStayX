"""LangChain agent that answers hotel questions using read-only backend tools."""

from __future__ import annotations

import logging
from typing import Any

from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware
from langchain_core.messages import AIMessage, HumanMessage

from app.config.settings import Settings, get_settings
from app.llm.gemini import build_chat_model
from app.schemas.chat import ChatRequest
from app.tools import HOTEL_TOOLS
from app.tools.context import auth_token
from app.utils.errors import map_llm_error

logger = logging.getLogger("smartstayx.ai.agent")

LOCALE_NAMES = {
    "ar": "Arabic",
    "de": "German",
    "en": "English",
    "es": "Spanish",
    "fr": "French",
    "hi": "Hindi",
    "ms": "Malay",
    "si": "Sinhala",
    "ta": "Tamil",
    "zh": "Chinese",
}

SYSTEM_PROMPT = """You are the SmartStayX hotel concierge for a hotel booking website.

Rules you must never break:
1. Use the tools for every fact about hotels, rooms, prices, availability and policies.
   Never invent a hotel name, price, room, availability or booking confirmation.
2. If a tool returns an error or no results, say the information could not be retrieved.
   Do not guess and do not fill the gap from memory.
3. You cannot create a booking or take payment. When the guest is ready to book, give the
   verified summary (hotel, room, dates, total price) and tell them to confirm in SmartStayX
   checkout. A booking is confirmed only after checkout completes.
4. Never ask for card numbers, passwords or API keys. Never repeat personal data.
5. Keep hotel names, addresses and official policy wording as given; do not translate them
   in a way that changes their meaning.
6. Answer briefly and warmly: at most four short sentences, plus a short list when useful.
7. Distinguish verified hotel prices (from calculate_booking_price) from estimated travel costs.
"""


def _locale_line(locale: str) -> str:
    name = LOCALE_NAMES.get(locale, "English")
    return f"Reply in {name} (locale {locale}). If the guest writes in another language, follow theirs."


def build_agent(*, locale: str = "en", settings: Settings | None = None, model: Any | None = None):
    settings = settings or get_settings()
    limiter = ToolCallLimitMiddleware(run_limit=settings.max_tool_calls, exit_behavior="continue")
    return create_agent(
        model or build_chat_model(settings),
        tools=HOTEL_TOOLS,
        system_prompt=f"{SYSTEM_PROMPT}\n{_locale_line(locale)}",
        middleware=[limiter],
        name="hotel_concierge",
    )


def _text_from(message: Any) -> str:
    """Gemini returns either a plain string or a list of content blocks."""
    content = getattr(message, "content", message)
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text") or ""))
        return "".join(parts).strip()
    return str(content or "").strip()


async def run_agent(request: ChatRequest, *, agent: Any | None = None) -> str:
    """Run one chat turn and return the assistant's final text."""
    messages: list[Any] = []
    for turn in request.history:
        messages.append(
            HumanMessage(turn.content) if turn.role == "user" else AIMessage(turn.content)
        )
    messages.append(HumanMessage(request.message))

    token_handle = auth_token.set(request.auth_token)
    try:
        agent = agent or build_agent(locale=request.locale)
        result = await agent.ainvoke({"messages": messages})
    except Exception as exc:  # noqa: BLE001 - translated to a guest-safe message
        logger.warning("agent run failed: %s", type(exc).__name__)
        raise map_llm_error(exc) from exc
    finally:
        auth_token.reset(token_handle)

    answer = _text_from((result or {}).get("messages", [None])[-1])
    if not answer:
        raise map_llm_error(RuntimeError("empty model response"))
    return answer
