"""Skill contract and formatting helpers for the SmartStayX AI agent."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class AgentSkill:
    """Metadata, prompt instructions, and boundaries for an internal agent skill."""

    name: str
    purpose: str
    instructions: str
    activation_rules: str
    permitted_tools: tuple[str, ...]
    boundaries: str
    fallback: str

    def render_prompt_block(self) -> str:
        tools = ", ".join(self.permitted_tools) if self.permitted_tools else "none"
        return (
            f"[Skill: {self.name}]\n"
            f"Purpose: {self.purpose}\n"
            f"Instructions: {self.instructions}\n"
            f"Permitted tools (read-only): {tools}\n"
            f"Boundaries: {self.boundaries}"
        )
