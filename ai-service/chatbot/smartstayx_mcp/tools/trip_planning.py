"""Trip planning, nearby places, recommendations, and travel info MCP tools."""
from chat_store import query_recommendations
from hotel_data import HOTEL
import rag_pipeline
from services.backend_client import api_request, err, ok
from smartstayx_mcp.security import sanitize_short_text, validate_dates, validate_guests
from smartstayx_mcp.tools.hotel_discovery import search_hotels
from voice_multilingual import round_coordinates


def plan_trip(
    destination: str,
    check_in_date: str,
    check_out_date: str,
    budget: float = 0.0,
    travelers: int = 2,
    interests: str = "",
    hotel_preference: str = "",
) -> dict:
    """Create a grounded trip plan with hotels, local attractions, itinerary, and clearly labeled estimated costs."""
    dest = sanitize_short_text(destination, max_len=80)
    if not dest:
        return err("VALIDATION_ERROR", "destination is required.")
    try:
        ci, co, nights = validate_dates(check_in_date, check_out_date)
        pax = validate_guests(travelers)
    except ValueError as exc:
        return err("VALIDATION_ERROR", str(exc))

    hotels_res = search_hotels(city=dest, hotel_type=hotel_preference, limit=5)
    hotels = hotels_res.get("data", {}).get("hotels", []) if hotels_res.get("ok") else []

    attractions = rag_pipeline.retrieve_knowledge(
        f"{dest} {sanitize_short_text(interests, max_len=120)}".strip(),
        category="local_attraction",
        top_k=4,
        min_score=0.10,
    )

    itinerary = []
    for day in range(1, min(nights, 7) + 1):
        spot = attractions[(day - 1) % len(attractions)]["title"] if attractions else f"Explore {dest}"
        itinerary.append({
            "day": day,
            "plan": f"Day {day} in {dest}: Check-in/stay focus & visit {spot}.",
        })

    estimated_nightly = 180.0
    if budget and float(budget) > 0 and nights > 0:
        estimated_nightly = round(float(budget) / nights, 2)
    estimated_total = round(estimated_nightly * nights, 2)

    return ok({
        "destination": dest,
        "check_in_date": ci,
        "check_out_date": co,
        "nights": nights,
        "travelers": pax,
        "hotel_options": hotels,
        "local_attractions": [{"title": a["title"], "info": a["content"], "source": a["source"]} for a in attractions],
        "suggested_itinerary": itinerary,
        "estimated_cost": {
            "currency": HOTEL["currency"],
            "estimated_total": estimated_total,
            "is_estimated": True,
            "label": "Estimated travel/stay cost only — confirm live room rates with calculate_price before booking.",
        },
    })


def search_nearby_places(
    destination: str = "",
    latitude: float = None,
    longitude: float = None,
    place_type: str = "attractions",
) -> dict:
    """Search nearby attractions or restaurants via Express /api/places/*."""
    kind = "restaurants" if str(place_type or "").strip().lower() == "restaurants" else "attractions"
    params = {}
    clean_dest = sanitize_short_text(destination, max_len=80)
    if clean_dest:
        params["destination"] = clean_dest
    elif latitude is not None and longitude is not None:
        try:
            rlat, rlon = round_coordinates(latitude, longitude)
            params["lat"] = rlat
            params["lng"] = rlon
        except ValueError as exc:
            return err("VALIDATION_ERROR", str(exc))
    else:
        return err("VALIDATION_ERROR", "Provide destination or latitude/longitude.")

    data, api_err = api_request("GET", f"/api/places/{kind}", params=params)
    if api_err:
        return api_err
    places = data.get("places") or data.get("results") or data.get(kind) or []
    return ok({"place_type": kind, "places": places[:10]})


def get_local_recommendations(
    category: str = "any",
    preference: str = "",
    auth_token: str = "",
) -> dict:
    """Get personalized Express recommendations when authenticated, or curated SmartStayX recommendations."""
    if auth_token and str(auth_token).strip():
        data, api_err = api_request("GET", "/api/recommendations/user", auth_token=auth_token)
        if not api_err:
            return ok({
                "source": "personalized",
                "recommendations": data.get("recommendations") or data.get("rooms") or [],
            })

    recs = query_recommendations(
        category=sanitize_short_text(category, max_len=32) or "any",
        preference=sanitize_short_text(preference, max_len=120),
    )
    return ok({"source": "curated", "recommendations": recs})


def get_travel_information(origin: str, destination: str, mode: str = "driving") -> dict:
    """Retrieve route and travel distance/duration via Express /api/routes."""
    clean_orig = sanitize_short_text(origin, max_len=100, field_name="origin", required=False)
    clean_dest = sanitize_short_text(destination, max_len=100, field_name="destination", required=False)
    if not clean_orig or not clean_dest:
        return err("VALIDATION_ERROR", "Both origin and destination are required.")

    clean_mode = sanitize_short_text(mode, max_len=24) or "driving"
    data, api_err = api_request(
        "GET",
        "/api/routes",
        params={"origin": clean_orig, "destination": clean_dest, "mode": clean_mode},
    )
    if api_err:
        return api_err
    return ok({
        "origin": clean_orig,
        "destination": clean_dest,
        "mode": clean_mode,
        "route": data.get("route") or data,
    })


def register(registry):
    registry.register_tool(plan_trip, group="trip_planning")
    registry.register_tool(search_nearby_places, group="trip_planning")
    registry.register_tool(get_local_recommendations, group="trip_planning")
    registry.register_tool(get_travel_information, group="trip_planning")
