"""search_hotels - find hotels and live rooms through the Express API."""

from __future__ import annotations

from pydantic import BaseModel, Field

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import compact_room, tool_error, tool_ok


class SearchArgs(BaseModel):
    city: str = Field(default="", max_length=80, description="City to search, for example 'Colombo'.")
    hotel_name: str = Field(default="", max_length=80, description="Hotel name fragment, if the guest named one.")
    room_type: str = Field(default="", max_length=60, description="Room type filter, for example 'Suite'.")
    max_price: float | None = Field(
        default=None, ge=0, description="Maximum price per night, in the hotel's own currency."
    )


@tool("search_hotels", args_schema=SearchArgs)
async def search_hotels(
    city: str = "",
    hotel_name: str = "",
    room_type: str = "",
    max_price: float | None = None,
) -> str:
    """Search SmartStayX hotels and currently bookable rooms by city, name, room type or price.

    Call this whenever the guest asks what is available. If the guest gave travel dates,
    follow up with check_room_availability before promising a room.
    """
    if not (city.strip() or hotel_name.strip()):
        return tool_error("Ask the guest which city or hotel they are interested in first.")

    client = get_backend_client()
    try:
        hotels_payload = await client.search_hotels(query=hotel_name.strip(), city=city.strip())
        rooms_payload = await client.list_rooms(
            destination=city.strip(),
            room_type=room_type.strip(),
            max_price=max_price,
        )
    except Exception as exc:  # noqa: BLE001 - never let a tool abort the agent run
        return tool_error(str(getattr(exc, "user_message", "") or "Hotel search is unavailable right now."))

    hotels = [
        {
            "hotelId": str(item.get("_id") or ""),
            "name": item.get("name") or "",
            "city": item.get("city") or "",
            "currency": item.get("currency") or "USD",
        }
        for item in hotels_payload.get("hotels") or []
    ]
    matched_hotel_ids = {h["hotelId"] for h in hotels if h["hotelId"]}
    raw_rooms = rooms_payload.get("rooms") or []
    if hotel_name.strip() and matched_hotel_ids:
        raw_rooms = [
            r for r in raw_rooms
            if str((r.get("hotel") or {}).get("_id") if isinstance(r.get("hotel"), dict) else r.get("hotel") or "") in matched_hotel_ids
        ]
    rooms = [compact_room(room) for room in raw_rooms]

    if not hotels and not rooms:
        return tool_ok(
            {
                "hotels": [],
                "rooms": [],
                "note": "No hotels or rooms matched. Tell the guest honestly and offer another city or date.",
            }
        )
    return tool_ok({"hotels": hotels, "rooms": rooms})
