"""calculate_booking_price - the booking engine's own dynamic price."""

from __future__ import annotations

from pydantic import Field

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import DateRange, tool_error, tool_ok


class PriceArgs(DateRange):
    room_id: str = Field(min_length=1, max_length=40, description="Room id from search_hotels.")
    guests: int = Field(default=1, ge=1, le=20, description="Number of guests.")
    offer_id: str | None = Field(default=None, max_length=40, description="Optional active offer id.")


@tool("calculate_booking_price", args_schema=PriceArgs)
async def calculate_booking_price(
    room_id: str,
    check_in: str,
    check_out: str,
    guests: int = 1,
    offer_id: str | None = None,
) -> str:
    """Get the verified total price for a room, including surcharges and discounts.

    Never estimate this yourself: quote the guest only what this tool returns.
    """
    client = get_backend_client()
    try:
        payload = await client.calculate_price(
            room_id=room_id,
            check_in=check_in,
            check_out=check_out,
            guests=guests,
            offer_id=offer_id,
        )
    except Exception as exc:  # noqa: BLE001
        return tool_error(str(getattr(exc, "user_message", "") or "Pricing is unavailable right now."))

    return tool_ok(
        {
            "roomId": room_id,
            "checkIn": check_in,
            "checkOut": check_out,
            "pricing": payload.get("pricing") or {},
            "bookingNote": "A booking is only confirmed after the guest checks out through SmartStayX.",
        }
    )
