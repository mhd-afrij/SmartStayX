"""Read-only HTTP client for the existing Express API.

Express stays the source of truth. This service never touches MongoDB, Redis or
Stripe, and never creates bookings.
"""

from __future__ import annotations

import re
from typing import Any

import httpx

from app.config.settings import Settings, get_settings
from app.utils.errors import BackendUnavailable, map_backend_error


# Model-supplied ids are interpolated into URL paths, so only plain identifiers are allowed
# (blocks "../", "?", "#" and "/" path or query injection into other Express routes).
_SAFE_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _safe_id(value: str) -> str:
    cleaned = (value or "").strip()
    if not _SAFE_ID.fullmatch(cleaned):
        raise BackendUnavailable("That identifier is not valid.")
    return cleaned


class BackendClient:
    def __init__(self, settings: Settings | None = None, transport: httpx.AsyncBaseTransport | None = None):
        self._settings = settings or get_settings()
        # `transport` lets tests inject httpx.MockTransport instead of a real socket.
        self._transport = transport

    async def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | None = None,
        token: str | None = None,
    ) -> dict[str, Any]:
        url = f"{self._settings.backend_base_url}/{path.lstrip('/')}"
        headers = {"Accept": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"

        try:
            async with httpx.AsyncClient(
                timeout=self._settings.request_timeout,
                transport=self._transport,
            ) as client:
                response = await client.request(method, url, params=params, json=json, headers=headers)
        except httpx.HTTPError as exc:
            raise map_backend_error(exc) from exc

        if response.status_code >= 400:
            detail_msg = None
            try:
                err_body = response.json()
                if isinstance(err_body, dict) and err_body.get("message"):
                    detail_msg = str(err_body["message"])
            except ValueError:
                detail_msg = None
            if response.status_code in {401, 403, 404} and detail_msg:
                raise BackendUnavailable(detail_msg)
            raise BackendUnavailable(
                "I could not reach our hotel system just now. Please try again in a moment.",
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise BackendUnavailable("Our hotel system returned an unexpected response.") from exc

        # The Express API reports most application failures as HTTP 200 with success:false.
        if isinstance(payload, dict) and payload.get("success") is False:
            message = str(payload.get("message") or "That information is not available right now.")
            raise BackendUnavailable(message)

        if not isinstance(payload, dict):
            raise BackendUnavailable("Our hotel system returned an unexpected response.")
        return payload

    async def search_hotels(self, *, query: str = "", city: str = "") -> dict[str, Any]:
        return await self._request("GET", "hotels/search", params={"query": query, "city": city})

    async def get_hotel(self, hotel_id: str) -> dict[str, Any]:
        return await self._request("GET", f"hotels/{_safe_id(hotel_id)}")

    async def list_rooms(
        self,
        *,
        destination: str = "",
        room_type: str = "",
        max_price: float | None = None,
        limit: int = 8,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"page": 1, "limit": max(1, min(limit, 20))}
        if destination:
            params["destination"] = destination
        if room_type:
            params["roomType"] = room_type
        if max_price is not None:
            params["maxPrice"] = max_price
        return await self._request("GET", "rooms", params=params)

    async def check_availability(self, *, room_id: str, check_in: str, check_out: str) -> dict[str, Any]:
        return await self._request(
            "POST",
            "bookings/check-availability",
            json={"room": _safe_id(room_id), "checkInDate": check_in, "checkOutDate": check_out},
        )

    async def calculate_price(
        self,
        *,
        room_id: str,
        check_in: str,
        check_out: str,
        guests: int = 1,
        offer_id: str | None = None,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "roomId": _safe_id(room_id),
            "checkInDate": check_in,
            "checkOutDate": check_out,
            "guests": guests,
        }
        if offer_id:
            body["offerId"] = _safe_id(offer_id)
        return await self._request("POST", "bookings/calculate-price", json=body)

    async def generate_itinerary(self, *, body: dict[str, Any], token: str) -> dict[str, Any]:
        # The itinerary route is Clerk-protected; the caller's own token is forwarded.
        return await self._request("POST", "itinerary/generate", json=body, token=token)

    async def get_guest_bookings(self, *, token: str) -> dict[str, Any]:
        return await self._request("GET", "bookings/user", token=token)

    async def get_booking_status(self, *, booking_id: str, token: str) -> dict[str, Any]:
        return await self._request("GET", f"bookings/{_safe_id(booking_id)}", token=token)

    async def create_service_request(
        self,
        *,
        booking_id: str,
        service_type: str,
        notes: str = "",
        token: str,
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            "services/request",
            json={
                "bookingId": _safe_id(booking_id),
                "serviceType": service_type,
                "requestDetails": notes,
            },
            token=token,
        )


def get_backend_client() -> BackendClient:
    return BackendClient()
