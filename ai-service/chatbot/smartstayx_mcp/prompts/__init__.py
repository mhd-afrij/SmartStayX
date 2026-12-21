"""Six reusable MCP prompts for SmartStayX concierge workflows."""


def concierge_welcome_prompt(guest_name: str = "Guest", preferred_language: str = "en") -> str:
    """Welcome prompt introducing SmartStayX concierge capabilities in the guest's language."""
    return (
        f"Greet {guest_name} warmly as the SmartStayX 24/7 concierge in language '{preferred_language}'. "
        "Offer help with hotel/room discovery, live pricing, bookings, trip planning, and guest services."
    )


def hotel_discovery_prompt(destination: str, guests: int = 2, budget: str = "flexible") -> str:
    """Guided prompt for discovering hotels and comparing rooms in a destination."""
    return (
        f"Help the guest find hotels in {destination} for {guests} guest(s) (budget: {budget}). "
        "Call search_hotels or search_hotels_by_location, then search_rooms and compare_rooms for top options."
    )


def concierge_booking_prompt(hotel_name: str, check_in_date: str, check_out_date: str) -> str:
    """Guided prompt enforcing availability check, price calculation, and server-side confirmation."""
    return (
        f"Assist the guest with booking {hotel_name} from {check_in_date} to {check_out_date}. "
        "Always call check_availability and calculate_price first, present the full summary, "
        "obtain explicit guest confirmation, call prepare_booking_confirmation for a confirmation_token, "
        "and only then call create_booking with confirmed=true."
    )


def booking_modification_prompt(booking_id: str, requested_change: str) -> str:
    """Guided prompt for checking booking ownership and safely modifying or cancelling a reservation."""
    return (
        f"Review booking {booking_id} using get_booking_details first. "
        f"Explain any policy/price impact for '{requested_change}', obtain explicit guest confirmation, "
        "and then call modify_booking or cancel_booking with confirmed=true."
    )


def trip_planning_prompt(destination: str, check_in_date: str, check_out_date: str, interests: str = "") -> str:
    """Guided prompt for grounded trip planning with clearly labeled estimated costs."""
    return (
        f"Create a grounded itinerary for {destination} ({check_in_date} to {check_out_date}, interests: {interests}). "
        "Use plan_trip, search_nearby_places, and get_travel_information. "
        "Clearly label estimated trip costs vs live room rates from calculate_price."
    )


def guest_support_prompt(booking_id: str, issue_summary: str) -> str:
    """Guided prompt for handling guest service requests or escalating support tickets."""
    return (
        f"Assist the guest with '{issue_summary}' for booking {booking_id}. "
        "Use create_service_request for in-stay room/housekeeping/maintenance needs, "
        "or create_support_request for billing/account/reservation support."
    )


def register_all_prompts(registry):
    registry.register_prompt(concierge_welcome_prompt)
    registry.register_prompt(hotel_discovery_prompt)
    registry.register_prompt(concierge_booking_prompt)
    registry.register_prompt(booking_modification_prompt)
    registry.register_prompt(trip_planning_prompt)
    registry.register_prompt(guest_support_prompt)
