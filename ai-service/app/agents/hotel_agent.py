"""LangChain agent that answers hotel questions using read-only backend tools."""

from __future__ import annotations

import logging
from typing import Any

from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware
from langchain_core.messages import AIMessage, HumanMessage

from app.agents.prompts import (
    LOCALE_NAMES,
    PROMPT_SECTIONS,
    build_system_prompt,
    locale_instruction,
)
from app.config.settings import Settings, get_settings
from app.llm.gemini import build_chat_model
from app.schemas.chat import ChatRequest
from app.services.chat_store import load_conversation_history, save_conversation_turn
from app.skills import resolve_active_skills
from app.tools import HOTEL_TOOLS
from app.tools.context import auth_token
from app.utils.errors import map_llm_error

logger = logging.getLogger("smartstayx.ai.agent")

# Preserved for backward compatibility with callers/tests importing SYSTEM_PROMPT or _locale_line.
SYSTEM_PROMPT = build_system_prompt(locale="en")


def _locale_line(locale: str) -> str:
    return locale_instruction(locale)


def build_agent(
    *,
    locale: str = "en",
    settings: Settings | None = None,
    model: Any | None = None,
    message: str = "",
    style: str | None = None,
):
    settings = settings or get_settings()
    limiter = ToolCallLimitMiddleware(run_limit=settings.max_tool_calls, exit_behavior="continue")
    tool_names = [getattr(tool, "name", str(tool)) for tool in HOTEL_TOOLS]
    active_skills = resolve_active_skills(
        message=message,
        style=style,
        allowed_tool_names=tool_names,
    )
    return create_agent(
        model or build_chat_model(settings),
        tools=HOTEL_TOOLS,
        system_prompt=build_system_prompt(locale=locale, skills=active_skills),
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
    history = request.history
    if not history and request.conversation_id:
        stored = load_conversation_history(
            request.conversation_id,
            user_id=request.user_id,
        )
        for turn in stored:
            messages.append(
                HumanMessage(turn["content"]) if turn["role"] == "user" else AIMessage(turn["content"])
            )
    else:
        for turn in history:
            messages.append(
                HumanMessage(turn.content) if turn.role == "user" else AIMessage(turn.content)
            )
    messages.append(HumanMessage(request.message))

    token_handle = auth_token.set(request.auth_token)
    try:
        agent = agent or build_agent(
            locale=request.locale,
            message=request.message,
            style=request.style,
        )
        result = await agent.ainvoke({"messages": messages})
    except Exception as exc:  # noqa: BLE001 - translated to a guest-safe message
        logger.warning("agent run failed: %s", type(exc).__name__)
        raise map_llm_error(exc) from exc
    finally:
        auth_token.reset(token_handle)

    answer = _text_from((result or {}).get("messages", [None])[-1])
    if not answer:
        raise map_llm_error(RuntimeError("empty model response"))
    if request.conversation_id:
        save_conversation_turn(
            request.conversation_id,
            user_message=request.message,
            assistant_reply=answer,
            user_id=request.user_id,
            locale=request.locale,
        )
    return answer
