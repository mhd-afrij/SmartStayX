"""Backward-compatible entrypoint and shim for SmartStayX Hotel MCP Server."""
import requests  # noqa: F401 - kept for test patching compatibility

from rag_pipeline import retrieve_knowledge  # noqa: F401
from smartstayx_mcp.security import confirmation_manager, idempotency_store  # noqa: F401

_IDEMPOTENCY_CACHE = idempotency_store
from smartstayx_mcp.server import create_streamable_http_app, main, mcp, registry  # noqa: F401
from smartstayx_mcp.tools.booking import (  # noqa: F401
    cancel_booking,
    create_booking,
    get_booking_details,
    get_booking_status,
    get_guest_booking_history,
    modify_booking,
    prepare_booking_confirmation,
)
from smartstayx_mcp.tools.guest_profile import (  # noqa: F401
    create_support_request,
    get_guest_preferences,
    get_guest_profile,
    get_support_request_status,
    update_guest_preferences,
)
from smartstayx_mcp.tools.guest_services import (  # noqa: F401
    cancel_service_request,
    create_service_request,
    get_hotel_policies,
    get_hotel_services,
    get_service_request_status,
)
from smartstayx_mcp.tools.hotel_discovery import (  # noqa: F401
    get_hotel_details,
    get_hotel_facilities,
    get_hotel_types,
    search_hotels,
    search_hotels_by_location,
)
from smartstayx_mcp.tools.room_discovery import (  # noqa: F401
    calculate_price,
    check_availability,
    compare_rooms,
    get_room_details,
    search_rooms,
)
from smartstayx_mcp.tools.trip_planning import (  # noqa: F401
    get_local_recommendations,
    get_travel_information,
    plan_trip,
    search_nearby_places,
)

if __name__ == "__main__":
    main()
