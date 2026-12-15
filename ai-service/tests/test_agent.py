"""Agent wrapper: message plumbing, token scoping and error translation."""

from __future__ import annotations

import pytest
from langchain_core.messages import AIMessage, HumanMessage

from app.agents.hotel_agent import _locale_line, _text_from, build_agent, run_agent
from app.config.settings import Settings, get_settings
from app.schemas.chat import ChatRequest, ChatTurn
from app.tools.context import auth_token
from app.utils.errors import ConfigError, GeminiUnavailable


class FakeAgent:
    def __init__(self, replies=None, error: Exception | None = None):
        self.replies = replies or []
        self.error = error
        self.seen: list = []

    async def ainvoke(self, payload):
        self.seen = payload["messages"]
        if self.error:
            raise self.error
        return {"messages": list(payload["messages"]) + self.replies}


async def test_run_agent_returns_the_final_text():
    agent = FakeAgent([AIMessage(content="Kyoto has rooms in December.")])
    request = ChatRequest(message="Any rooms in Kyoto?", locale="en")

    answer = await run_agent(request, agent=agent)

    assert answer == "Kyoto has rooms in December."
    assert isinstance(agent.seen[-1], HumanMessage)


async def test_run_agent_replays_short_history():
    agent = FakeAgent([AIMessage(content="Sure.")])
    request = ChatRequest(
        message="And for two guests?",
        history=[ChatTurn(role="user", content="Kyoto"), ChatTurn(role="assistant", content="Noted.")],
    )

    await run_agent(request, agent=agent)

    roles = [type(m).__name__ for m in agent.seen]
    assert roles[:3] == ["HumanMessage", "AIMessage", "HumanMessage"]


async def test_run_agent_scopes_and_clears_the_token():
    seen = {}

    class TokenAgent(FakeAgent):
        async def ainvoke(self, payload):
            seen["during"] = auth_token.get()
            return {"messages": [AIMessage(content="ok")]}

    await run_agent(ChatRequest(message="plan my trip", auth_token="clerk-token"), agent=TokenAgent())

    assert seen["during"] == "clerk-token"
    assert auth_token.get() is None


async def test_run_agent_translates_provider_failures():
    agent = FakeAgent(error=RuntimeError("429 RESOURCE_EXHAUSTED"))
    with pytest.raises(GeminiUnavailable) as excinfo:
        await run_agent(ChatRequest(message="hi"), agent=agent)
    assert "busy" in excinfo.value.user_message.lower()


def test_build_agent_refuses_without_a_key():
    settings = Settings(gemini_api_key="", gemini_model="gemini-3.5-flash")
    with pytest.raises(ConfigError):
        build_agent(settings=settings)


def test_text_from_handles_both_content_shapes():
    assert _text_from(AIMessage(content="plain")) == "plain"
    assert _text_from(AIMessage(content=[{"type": "text", "text": "a"}, "b"])) == "ab"


def test_locale_line_mentions_tamil():
    assert "Tamil" in _locale_line("ta")
    assert "English" in _locale_line("xx")
    get_settings.cache_clear()
