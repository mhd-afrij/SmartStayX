"""SmartStayX brand facts, fallback room config, and curated recommendations."""

HOTEL = {
    "name": "SmartStayX",
    "tagline": "Luxury Stays & Serene Escapes",
    "currency": "USD",
    "phone": "+94 11 234 5678",
    "email": "concierge@smartstayx.com",
    "address": "SmartStayX Partner Hotels Worldwide",
    "check_in_time": "3:00 PM",
    "check_out_time": "11:00 AM",
    "facilities": [
        "Handpicked boutique resorts, serene city escapes, and private suites",
        "24/7 AI Concierge & personalized trip planning",
        "High-speed Wi-Fi across all partner properties",
        "Spa, infinity pools, and curated dining experiences",
        "Airport transfers & private chauffeur arrangements on request",
    ],
    "policies": [
        "Free cancellation up to 24 hours before check-in on eligible stays.",
        "Dynamic pricing adjusts rates based on seasonality, length of stay, and availability.",
        "Check-in from 3:00 PM; check-out by 11:00 AM (early/late requests subject to availability).",
        "24/7 guest support via My Bookings or SmartStayX Concierge.",
    ],
}

# Fallback seed only used if SmartStayX's `rooms` collection is empty.
ROOMS = [
    ("Deluxe Suite", 280, 2, 5),
    ("Oceanfront Villa", 520, 4, 3),
    ("Presidential Sanctuary", 890, 6, 2),
]

# Curated recommendations. category: attraction | restaurant | amenity | activity
RECOMMENDATIONS = [
    {"category": "attraction", "name": "Galle Fort & Southern Coast", "tags": "sri lanka galle history sunset coastal",
     "info": "UNESCO-listed heritage fort with boutique villas and oceanfront dining."},
    {"category": "attraction", "name": "Baa Atoll Biosphere Reserve", "tags": "maldives beach ocean diving luxury",
     "info": "Crystal-clear lagoon stays, coral reefs, and private overwater sanctuaries."},
    {"category": "attraction", "name": "Dubai Marina & Downtown", "tags": "dubai city luxury skyline shopping",
     "info": "Iconic skyline suites, desert escapes, and Michelin-starred dining."},
    {"category": "restaurant", "name": "SmartStayX Signature Dining", "tags": "dining seafood local fine dining",
     "info": "Chef-curated tasting menus and coastal cuisine at partner resorts."},
    {"category": "amenity", "name": "Sanctuary Spa & Wellness", "tags": "relax massage couple spa wellness",
     "info": "Holistic Ayurvedic treatments, couples suites, and private thermal pools."},
    {"category": "amenity", "name": "Private Infinity Pools", "tags": "pool swimming relax sunset suite",
     "info": "Heated rooftop and beachfront infinity pools across our partner properties."},
    {"category": "activity", "name": "Custom Luxury Itinerary", "tags": "trip planner itinerary bespoke",
     "info": "Use SmartStayX Trip Planner for a tailored day-by-day luxury travel plan."},
    {"category": "activity", "name": "Private Sunset Yacht Cruise", "tags": "adventure sea couple luxury",
     "info": "Available at coastal partner resorts in Maldives, Galle, and Dubai."},
]
