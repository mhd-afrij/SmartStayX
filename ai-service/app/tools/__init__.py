"""Every tool the hotel agent may call. All are read-only against Express."""

from app.tools.availability import check_room_availability
from app.tools.hotel_details import get_hotel_details
from app.tools.hotel_policies import get_hotel_policies
from app.tools.hotel_search import search_hotels
from app.tools.pricing import calculate_booking_price
from app.tools.trip_planner import generate_trip_plan

HOTEL_TOOLS = [
    search_hotels,
    get_hotel_details,
    check_room_availability,
    calculate_booking_price,
    get_hotel_policies,
    generate_trip_plan,
]

__all__ = ["HOTEL_TOOLS"]
