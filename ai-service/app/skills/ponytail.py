"""Ponytail skill: minimal-step, minimal-tool execution without cutting safety."""

from __future__ import annotations

from app.skills.base import AgentSkill

READ_ONLY_TOOLS = (
    "search_hotels",
    "get_hotel_details",
    "check_room_availability",
    "calculate_booking_price",
    "get_hotel_policies",
    "search_hotel_knowledge",
    "generate_trip_plan",
    "get_guest_bookings",
    "get_booking_status",
)

PONYTAIL_SKILL = AgentSkill(
    name="ponytail",
    purpose=(
        "Solve the guest's request with the fewest tool calls and smallest direct answer, "
        "without skipping verification, security, or privacy checks."
    ),
    instructions=(
        "1. Pick the single narrowest read-only tool that answers the question.\n"
        "2. Do not make speculative extra tool calls or repeat identical lookups.\n"
        "3. Do not invent unrequested add-ons, upsells, or assumptions.\n"
        "4. If a required input (dates, room, destination) is missing, ask one direct question."
    ),
    activation_rules="Active by default on all hotel concierge turns unless explicitly disabled.",
    permitted_tools=READ_ONLY_TOOLS,
    boundaries=(
        "Read-only tools only. Never skip availability or pricing tool verification, "
        "never fabricate facts, and never bypass auth or booking checkout rules."
    ),
    fallback="If skill resolution fails, follow base tool-selection and conciseness rules.",
)


def should_activate_ponytail(message: str = "", style: str | None = None) -> bool:
    """Ponytail is the default operational discipline unless explicitly turned off."""
    normalized = (style or "").strip().lower()
    if normalized == "ponytail_off":
        return False
    return True
