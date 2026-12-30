"""Authenticated guest booking-status and service-request tools."""

from __future__ import annotations

from langchain_core.tools import tool
from pydantic import BaseModel, Field

from app.services.backend_client import get_backend_client
from app.tools.common import tool_error, tool_ok
from app.tools.context import auth_token
from app.utils.errors import AppError

_ALLOWED_SERVICE_TYPES = {"housekeeping", "room_service", "maintenance", "airport_transfer", "concierge"}


class BookingLookupInput(BaseModel):
    booking_id: str = Field(min_length=6, max_length=64, description="Booking ID belonging to the signed-in guest")


class ServiceRequestInput(BaseModel):
    booking_id: str = Field(min_length=6, max_length=64, description="Confirmed booking ID")
    service_type: str = Field(description="One of: housekeeping, room_service, maintenance, airport_transfer, concierge")
    notes: str = Field(default="", max_length=300, description="Short request details")


@tool
async def get_guest_bookings() -> str:
    """List the signed-in guest's own bookings from Express."""
    token = auth_token.get()
    if not token:
        return tool_error("Please sign in to SmartStayX to view your bookings.")
    try:
        payload = await get_backend_client().get_guest_bookings(token=token)
        bookings = payload.get("bookings") or payload.get("data") or []
        trimmed = [
            {
                "bookingId": str(b.get("_id") or b.get("id") or ""),
                "status": b.get("status"),
                "isPaid": bool(b.get("isPaid")),
                "checkInDate": b.get("checkInDate"),
                "checkOutDate": b.get("checkOutDate"),
                "totalPrice": b.get("totalPrice"),
            }
            for b in (bookings if isinstance(bookings, list) else [])[:10]
        ]
        return tool_ok({"bookings": trimmed})
    except AppError as exc:
        return tool_error(exc.user_message)
    except Exception:  # noqa: BLE001 - never leak raw tracebacks across MCP
        return tool_error("Unable to retrieve your bookings right now.")


@tool(args_schema=BookingLookupInput)
async def get_booking_status(booking_id: str) -> str:
    """Check status and payment state of one booking owned by the signed-in guest."""
    token = auth_token.get()
    if not token:
        return tool_error("Please sign in to SmartStayX to check booking status.")
    try:
        payload = await get_backend_client().get_booking_status(booking_id=booking_id.strip(), token=token)
        booking = payload.get("booking") or payload.get("data") or payload
        if not isinstance(booking, dict):
            return tool_error("Booking not found.")
        return tool_ok(
            {
                "bookingId": str(booking.get("_id") or booking.get("id") or booking_id),
                "status": booking.get("status"),
                "isPaid": bool(booking.get("isPaid")),
                "checkInDate": booking.get("checkInDate"),
                "checkOutDate": booking.get("checkOutDate"),
                "totalPrice": booking.get("totalPrice"),
            }
        )
    except AppError as exc:
        return tool_error(exc.user_message)
    except Exception:  # noqa: BLE001 - never leak raw tracebacks across MCP
        return tool_error("Unable to check booking status right now.")


@tool(args_schema=ServiceRequestInput)
async def request_hotel_service(booking_id: str, service_type: str, notes: str = "") -> str:
    """Submit a guest service request (housekeeping, room_service, etc.) for an active booking."""
    token = auth_token.get()
    if not token:
        return tool_error("Please sign in to SmartStayX to request hotel services.")
    normalized = service_type.strip().lower()
    if normalized not in _ALLOWED_SERVICE_TYPES:
        return tool_error(f"Unsupported service_type. Choose from: {', '.join(sorted(_ALLOWED_SERVICE_TYPES))}.")
    try:
        payload = await get_backend_client().create_service_request(
            booking_id=booking_id.strip(),
            service_type=normalized,
            notes=notes.strip(),
            token=token,
        )
        return tool_ok({"requested": True, "serviceType": normalized, "response": payload.get("message") or "Submitted"})
    except AppError as exc:
        return tool_error(exc.user_message)
    except Exception:  # noqa: BLE001 - never leak raw tracebacks across MCP
        return tool_error("Unable to submit your service request right now.")
