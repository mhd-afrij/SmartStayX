"""generate_trip_plan - reuse the existing Express itinerary planner.

No planning logic lives here. Express fetches real places and stores the itinerary;
this tool only forwards the guest's own Clerk token to the protected endpoint.
"""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator

from langchain.tools import tool

from app.services.backend_client import get_backend_client
from app.tools.common import tool_error, tool_ok, validate_iso_date
from app.tools.context import auth_token


class TripPlanArgs(BaseModel):
    destination: str = Field(min_length=1, max_length=80, description="City or area to plan around.")
    days: int = Field(default=2, ge=1, le=14, description="Number of days, 1 to 14.")
    start_date: str | None = Field(
        default=None,
        description="First day of the trip as YYYY-MM-DD. Omit if the guest has no fixed dates.",
    )

    @field_validator("start_date")
    @classmethod
    def _check_start(cls, value: str | None) -> str | None:
        return validate_iso_date(value) if value else value


@tool("generate_trip_plan", args_schema=TripPlanArgs)
async def generate_trip_plan(destination: str, days: int = 2, start_date: str | None = None) -> str:
    """Build a day-by-day itinerary from real SmartStayX places for a destination.

    Requires a signed-in guest. Costs returned as travel estimates are clearly not hotel prices.
    """
    token = auth_token.get()
    if not token:
        return tool_error("The guest must be signed in to build a saved trip plan.")

    body: dict[str, object] = {"destination": destination.strip(), "days": days}
    if start_date:
        body["startDate"] = start_date

    client = get_backend_client()
    try:
        payload = await client.generate_itinerary(body=body, token=token)
    except Exception as exc:  # noqa: BLE001
        return tool_error(str(getattr(exc, "user_message", "") or "Trip planning is unavailable right now."))

    return tool_ok(
        {
            "destination": destination,
            "days": payload.get("days") or [],
            "source": payload.get("source") or "unknown",
            "note": "Places are verified from SmartStayX. Travel costs are estimates, not hotel prices.",
        }
    )
