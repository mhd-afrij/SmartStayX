"""Tool package registration for SmartStayX MCP."""
from smartstayx_mcp.tools import (
    booking,
    guest_profile,
    guest_services,
    hotel_discovery,
    room_discovery,
    trip_planning,
)


def register_all_tools(registry):
    hotel_discovery.register(registry)
    room_discovery.register(registry)
    booking.register(registry)
    guest_services.register(registry)
    trip_planning.register(registry)
    guest_profile.register(registry)
