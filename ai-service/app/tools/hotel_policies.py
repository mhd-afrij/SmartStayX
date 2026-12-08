"""get_hotel_policies - the only policies SmartStayX actually stores."""

from __future__ import annotations

from pydantic import BaseModel, Field

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import tool_error, tool_ok


class PoliciesArgs(BaseModel):
    hotel_id: str = Field(min_length=1, max_length=40, description="Hotel id returned by search_hotels.")


@tool("get_hotel_policies", args_schema=PoliciesArgs)
async def get_hotel_policies(hotel_id: str) -> str:
    """Fetch check-in/check-out times and the cancellation terms stored for one hotel.

    Anything missing from the reply is genuinely not recorded, so say so instead of guessing.
    """
    client = get_backend_client()
    try:
        payload = await client.get_hotel(hotel_id)
    except Exception as exc:  # noqa: BLE001
        return tool_error(str(getattr(exc, "user_message", "") or "Hotel policies are unavailable right now."))

    hotel = payload.get("hotel") or {}
    settings = hotel.get("operationalSettings") or {}
    cancellation = settings.get("cancellation") or {}

    return tool_ok(
        {
            "hotelId": str(hotel.get("_id") or ""),
            "hotelName": hotel.get("name") or "",
            "checkInTime": settings.get("checkInTime") or "",
            "checkOutTime": settings.get("checkOutTime") or "",
            "freeCancellationHours": cancellation.get("freeCancellationHours"),
            "cancellationPenaltyPercent": cancellation.get("penaltyPercent"),
            "note": (
                "Only check-in/check-out times and cancellation terms are stored. "
                "Pets, children, parking and extra-bed rules are not recorded for this hotel."
            ),
        }
    )
