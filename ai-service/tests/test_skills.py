"""Tests for Ponytail & Caveman skills, modular prompt construction, and safe fallback."""

from __future__ import annotations

from langchain_core.messages import AIMessage

from app.agents import hotel_agent
from app.agents.prompts import PROMPT_SECTIONS, build_system_prompt
from app.config.settings import Settings
from app.schemas.chat import ChatRequest
from app.skills import (
    CAVEMAN_SKILL,
    PONYTAIL_SKILL,
    AgentSkill,
    get_skill,
    list_skills,
    resolve_active_skills,
    validate_skill_tools,
)
from app.tools import HOTEL_TOOLS


def test_skill_discovery_and_lookup():
    names = [skill.name for skill in list_skills()]
    assert names == ["ponytail", "caveman"]
    assert get_skill("ponytail") is PONYTAIL_SKILL
    assert get_skill("CAVEMAN") is CAVEMAN_SKILL
    assert get_skill("unknown-skill") is None


def test_ponytail_active_by_default_and_respects_opt_out():
    active_default = resolve_active_skills(message="Any rooms in Colombo?")
    assert active_default == [PONYTAIL_SKILL]

    opted_out = resolve_active_skills(message="Any rooms?", style="ponytail_off")
    assert opted_out == []


def test_caveman_activates_on_style_or_message_cue():
    by_style = resolve_active_skills(message="List rooms in Galle", style="caveman")
    assert by_style == [PONYTAIL_SKILL, CAVEMAN_SKILL]

    for cue in ("be brief", "give me a short answer", "tl;dr please", "caveman mode"):
        by_cue = resolve_active_skills(message=f"Hotels in Kandy, {cue}")
        assert CAVEMAN_SKILL in by_cue


def test_skill_tool_boundary_validation():
    hotel_tool_names = [t.name for t in HOTEL_TOOLS]
    assert validate_skill_tools(PONYTAIL_SKILL, hotel_tool_names) is True
    assert validate_skill_tools(CAVEMAN_SKILL, hotel_tool_names) is True

    unsafe_skill = AgentSkill(
        name="unsafe",
        purpose="test",
        instructions="test",
        activation_rules="never",
        permitted_tools=("delete_database",),
        boundaries="none",
        fallback="none",
    )
    assert validate_skill_tools(unsafe_skill, hotel_tool_names) is False


def test_skill_resolution_falls_back_safely_on_error(monkeypatch):
    def broken_trigger(*, message="", style=None):
        raise RuntimeError("boom")

    monkeypatch.setattr("app.skills.registry.should_activate_ponytail", broken_trigger)
    assert resolve_active_skills(message="hi") == []


def test_modular_prompt_contains_all_required_sections_and_locales():
    expected_keys = {
        "identity",
        "domain_knowledge",
        "communication",
        "tool_selection",
        "skill_activation",
        "booking_restrictions",
        "security_privacy",
        "error_handling",
        "formatting",
        "language_support",
    }
    assert set(PROMPT_SECTIONS.keys()) == expected_keys

    prompt = build_system_prompt(locale="ta", skills=[PONYTAIL_SKILL, CAVEMAN_SKILL])
    assert "## Identity & Responsibilities" in prompt
    assert "## Booking & Availability Restrictions" in prompt
    assert "[Skill: ponytail]" in prompt
    assert "[Skill: caveman]" in prompt
    assert "Tamil (locale ta)" in prompt


async def test_run_agent_passes_message_and_style_to_build_agent(monkeypatch):
    captured = {}

    class StubAgent:
        async def ainvoke(self, payload):
            return {"messages": [AIMessage(content="Colombo: 2 rooms from $120.")]}

    def fake_build_agent(*, locale="en", settings=None, model=None, message="", style=None):
        captured["locale"] = locale
        captured["message"] = message
        captured["style"] = style
        return StubAgent()

    monkeypatch.setattr(hotel_agent, "build_agent", fake_build_agent)
    answer = await hotel_agent.run_agent(
        ChatRequest(message="Colombo rooms, be brief", locale="en", style="caveman")
    )

    assert answer == "Colombo: 2 rooms from $120."
    assert captured == {"locale": "en", "message": "Colombo rooms, be brief", "style": "caveman"}


def test_build_agent_injects_skill_prompt_into_create_agent(monkeypatch):
    captured = {}

    def fake_create_agent(model, *, tools, system_prompt, middleware, name):
        captured["system_prompt"] = system_prompt
        captured["tool_names"] = [t.name for t in tools]
        captured["name"] = name
        return object()

    monkeypatch.setattr(hotel_agent, "create_agent", fake_create_agent)
    settings = Settings(gemini_api_key="test-key", gemini_model="gemini-3.5-flash")
    hotel_agent.build_agent(
        locale="ta",
        settings=settings,
        model=object(),
        message="Kandy rooms, short answer",
    )

    assert "[Skill: ponytail]" in captured["system_prompt"]
    assert "[Skill: caveman]" in captured["system_prompt"]
    assert "Tamil (locale ta)" in captured["system_prompt"]
    assert "search_hotels" in captured["tool_names"]
    assert captured["name"] == "hotel_concierge"
