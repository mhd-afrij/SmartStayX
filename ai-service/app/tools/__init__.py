"""Centralized tools for the SmartStayX AI hotel concierge."""

from app.tools.availability import check_room_availability
from app.tools.guest_actions import get_booking_status, get_guest_bookings, request_hotel_service
from app.tools.hotel_details import get_hotel_details
from app.tools.hotel_policies import get_hotel_policies
from app.tools.hotel_search import search_hotels
from app.tools.knowledge import search_hotel_knowledge
from app.tools.pricing import calculate_booking_price
from app.tools.trip_planner import generate_trip_plan

HOTEL_TOOLS = [
    search_hotels,
    get_hotel_details,
    check_room_availability,
    calculate_booking_price,
    get_hotel_policies,
    search_hotel_knowledge,
    generate_trip_plan,
    get_guest_bookings,
    get_booking_status,
    request_hotel_service,
]

__all__ = ["HOTEL_TOOLS"]
