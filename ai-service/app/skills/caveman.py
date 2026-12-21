"""Caveman skill: terse, high-signal guest responses with exact facts preserved."""

from __future__ import annotations

import re

from app.skills.base import AgentSkill
from app.skills.ponytail import READ_ONLY_TOOLS

_CAVEMAN_TRIGGERS = re.compile(
    r"\b(caveman|be brief|keep it brief|short answer|shorter|less words|tl;?dr|concise mode)\b",
    re.IGNORECASE,
)

CAVEMAN_SKILL = AgentSkill(
    name="caveman",
    purpose=(
        "Deliver ultra-terse, answer-first responses with zero conversational filler "
        "while preserving every price, date, hotel name, policy, and negation verbatim."
    ),
    instructions=(
        "1. Put the direct answer in the first sentence.\n"
        "2. Drop greetings, pleasantries, filler, and closing offers.\n"
        "3. Keep all numbers, currencies, dates, hotel names, and negations (not/no/never) exact.\n"
        "4. Use short bullet points for multi-room or multi-hotel comparisons."
    ),
    activation_rules=(
        "Activate when request style is 'caveman' or guest asks for brief/short/caveman answers."
    ),
    permitted_tools=READ_ONLY_TOOLS,
    boundaries=(
        "Never drop security warnings, privacy rules, booking confirmation disclaimers, "
        "or verified tool outputs for brevity. Read-only tools only."
    ),
    fallback="If not triggered or on error, use the standard warm concise concierge tone.",
)


def should_activate_caveman(message: str = "", style: str | None = None) -> bool:
    """Activate caveman response compression on explicit style or brevity cues."""
    if (style or "").strip().lower() == "caveman":
        return True
    return bool(_CAVEMAN_TRIGGERS.search(message or ""))
