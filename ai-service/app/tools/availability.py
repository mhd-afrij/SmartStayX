"""check_room_availability - ask Express whether a room is free for the dates."""

from __future__ import annotations

from pydantic import Field

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import DateRange, tool_error, tool_ok


class AvailabilityArgs(DateRange):
    room_id: str = Field(min_length=1, max_length=40, description="Room id from search_hotels.")


@tool("check_room_availability", args_schema=AvailabilityArgs)
async def check_room_availability(room_id: str, check_in: str, check_out: str) -> str:
    """Check whether a specific room is still free between two dates.

    The answer comes from the booking engine, so it is the only source of truth for availability.
    """
    client = get_backend_client()
    try:
        payload = await client.check_availability(room_id=room_id, check_in=check_in, check_out=check_out)
    except Exception as exc:  # noqa: BLE001
        return tool_error(str(getattr(exc, "user_message", "") or "Availability is unavailable right now."))

    return tool_ok(
        {
            "roomId": room_id,
            "checkIn": check_in,
            "checkOut": check_out,
            "isAvailable": bool(payload.get("isAvailable")),
        }
    )
