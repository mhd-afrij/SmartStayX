"""get_hotel_details - public hotel profile without internal identifiers."""

from __future__ import annotations

from pydantic import BaseModel, Field

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import tool_error, tool_ok


class HotelDetailsArgs(BaseModel):
    hotel_id: str = Field(min_length=1, max_length=40, description="Hotel id returned by search_hotels.")


@tool("get_hotel_details", args_schema=HotelDetailsArgs)
async def get_hotel_details(hotel_id: str) -> str:
    """Fetch one hotel's public profile: name, address, city, description and check-in times."""
    client = get_backend_client()
    try:
        payload = await client.get_hotel(hotel_id)
    except Exception as exc:  # noqa: BLE001
        return tool_error(str(getattr(exc, "user_message", "") or "Hotel details are unavailable right now."))

    hotel = payload.get("hotel") or {}
    settings = hotel.get("operationalSettings") or {}
    # Whitelist: never forward `owner` (a Clerk user id) to Gemini.
    return tool_ok(
        {
            "hotelId": str(hotel.get("_id") or ""),
            "name": hotel.get("name") or "",
            "city": hotel.get("city") or "",
            "address": hotel.get("address") or "",
            "description": hotel.get("description") or "",
            "currency": hotel.get("currency") or "USD",
            "checkInTime": settings.get("checkInTime") or "",
            "checkOutTime": settings.get("checkOutTime") or "",
        }
    )
