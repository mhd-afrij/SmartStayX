"""Skill discovery, activation, boundary validation, and safe fallback."""

from __future__ import annotations

import logging
from typing import Iterable

from app.skills.base import AgentSkill
from app.skills.caveman import CAVEMAN_SKILL, should_activate_caveman
from app.skills.ponytail import PONYTAIL_SKILL, should_activate_ponytail

logger = logging.getLogger("smartstayx.ai.skills")

SKILL_REGISTRY: dict[str, AgentSkill] = {
    PONYTAIL_SKILL.name: PONYTAIL_SKILL,
    CAVEMAN_SKILL.name: CAVEMAN_SKILL,
}


def list_skills() -> list[AgentSkill]:
    """Return all registered skills in deterministic order."""
    return list(SKILL_REGISTRY.values())


def get_skill(name: str) -> AgentSkill | None:
    """Look up a skill by case-insensitive name, returning None when unknown."""
    return SKILL_REGISTRY.get((name or "").strip().lower())


def validate_skill_tools(skill: AgentSkill, allowed_tool_names: Iterable[str]) -> bool:
    """Ensure a skill never requests tools outside the agent's authorized toolset."""
    allowed = set(allowed_tool_names)
    return set(skill.permitted_tools).issubset(allowed)


def resolve_active_skills(
    *,
    message: str = "",
    style: str | None = None,
    allowed_tool_names: Iterable[str] | None = None,
) -> list[AgentSkill]:
    """Select active skills for one turn with safe fallback on any error."""
    active: list[AgentSkill] = []
    allowed = set(allowed_tool_names) if allowed_tool_names is not None else None

    try:
        if should_activate_ponytail(message=message, style=style):
            if allowed is None or validate_skill_tools(PONYTAIL_SKILL, allowed):
                active.append(PONYTAIL_SKILL)
        if should_activate_caveman(message=message, style=style):
            if allowed is None or validate_skill_tools(CAVEMAN_SKILL, allowed):
                active.append(CAVEMAN_SKILL)
    except Exception as exc:  # noqa: BLE001 - safe fallback keeps concierge available
        logger.warning("skill resolution failed (%s); falling back to base prompt", type(exc).__name__)
        return []

    return active
