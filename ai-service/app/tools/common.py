"""Shared helpers for tool argument validation and result shaping."""

from __future__ import annotations

import json
from datetime import date
from typing import Any

from pydantic import BaseModel, Field, model_validator

_DATE_FORMAT = "must be an ISO date (YYYY-MM-DD)"


def validate_iso_date(value: str) -> str:
    try:
        date.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(_DATE_FORMAT) from exc
    return value


class DateRange(BaseModel):
    """Check-in/check-out pair shared by availability and pricing tools."""

    check_in: str = Field(description="Check-in date, YYYY-MM-DD")
    check_out: str = Field(description="Check-out date, YYYY-MM-DD")

    @model_validator(mode="after")
    def _ordered(self) -> "DateRange":
        validate_iso_date(self.check_in)
        validate_iso_date(self.check_out)
        if date.fromisoformat(self.check_out) <= date.fromisoformat(self.check_in):
            raise ValueError("check_out must be after check_in")
        return self


def tool_ok(data: Any) -> str:
    """Tools return JSON strings so the model never guesses at the payload."""
    return json.dumps({"ok": True, "data": data}, ensure_ascii=False, default=str)


def tool_error(message: str) -> str:
    return json.dumps({"ok": False, "error": message}, ensure_ascii=False)


def compact_room(room: dict[str, Any], *, amenity_limit: int = 5) -> dict[str, Any]:
    """Trim a room row to the fields a guest-facing answer needs."""
    hotel = room.get("hotel") if isinstance(room.get("hotel"), dict) else {}
    return {
        "roomId": str(room.get("_id") or room.get("id") or ""),
        "hotelId": str(hotel.get("_id") or room.get("hotel") or ""),
        "hotelName": room.get("hotelName") or hotel.get("name") or "",
        "city": room.get("hotelCity") or hotel.get("city") or "",
        "roomType": room.get("roomType") or "",
        "pricePerNight": room.get("pricePerNight"),
        "currency": hotel.get("currency") or "USD",
        "maxGuests": room.get("maxGuests"),
        "amenities": list(room.get("amenities") or [])[:amenity_limit],
    }
