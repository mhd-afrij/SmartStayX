"""SmartStayX AI Concierge tools backed by the live SmartStayX MongoDB database."""
import random
import re
import string
from datetime import date, datetime, timezone

from db import get_db
from hotel_data import HOTEL, RECOMMENDATIONS


# ---------- helpers ----------
def _parse_date(text):
    try:
        return datetime.strptime(text, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        raise ValueError(f"Date '{text}' is not valid. Use YYYY-MM-DD, e.g. 2026-12-25.")


def _check_dates(check_in, check_out):
    d_in, d_out = _parse_date(check_in), _parse_date(check_out)
    if d_in < date.today():
        raise ValueError("Check-in date is in the past.")
    if d_out <= d_in:
        raise ValueError("Check-out must be after check-in.")
    return d_in, d_out, (d_out - d_in).days


def _room_is_free(db, room_doc, check_in, check_out, ignore_ref=None):
    room_id = room_doc["_id"]
    d_in = datetime.strptime(check_in, "%Y-%m-%d")
    d_out = datetime.strptime(check_out, "%Y-%m-%d")

    # Check SmartStayX main bookings collection (checkInDate / checkOutDate)
    main_conflict = db["bookings"].count_documents({
        "room": room_id,
        "status": {"$nin": ["cancelled", "rejected"]},
        "checkInDate": {"$lt": d_out},
        "checkOutDate": {"$gt": d_in},
    })
    if main_conflict > 0:
        return False

    # Check chatbot_bookings collection
    chat_query = {
        "room_id": str(room_id),
        "status": "confirmed",
        "check_in": {"$lt": check_out},
        "check_out": {"$gt": check_in},
    }
    if ignore_ref:
        chat_query["ref"] = {"$ne": ignore_ref}
    return db["chatbot_bookings"].count_documents(chat_query) == 0


def _find_booking(db, ref, phone):
    row = db["chatbot_bookings"].find_one({"ref": (ref or "").upper().strip()})
    digits = lambda s: "".join(ch for ch in (s or "") if ch.isdigit())
    if not row or digits(row.get("phone"))[-9:] != digits(phone)[-9:] or not digits(phone):
        raise ValueError("No booking found with that reference and phone number.")
    return row


def _new_ref():
    return "SX" + "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


# ---------- tools the AI can use ----------
def list_hotels(city=""):
    db = get_db()
    query = {"approvalStatus": {"$ne": "rejected"}}
    if city and city.strip():
        rx = re.compile(re.escape(city.strip()), re.IGNORECASE)
        query["$or"] = [{"city": rx}, {"country": rx}, {"destination": rx}, {"name": rx}]

    hotels = []
    for h in db["hotels"].find(query).sort("rating", -1).limit(10):
        hotels.append({
            "name": h.get("name", ""),
            "city": h.get("city", ""),
            "country": h.get("country", ""),
            "star_rating": h.get("starRating", 4),
            "rating": h.get("rating", 4.8),
            "currency": h.get("currency", HOTEL["currency"]),
            "check_in_time": (h.get("operationalSettings") or {}).get("checkInTime", HOTEL["check_in_time"]),
            "check_out_time": (h.get("operationalSettings") or {}).get("checkOutTime", HOTEL["check_out_time"]),
        })
    if not hotels:
        return {"hotels": [], "message": "No matching SmartStayX partner hotels found."}
    return {"hotels": hotels}


def search_rooms(check_in, check_out, guests, city=""):
    _, _, nights = _check_dates(check_in, check_out)
    db = get_db()
    query = {
        "isAvailable": {"$ne": False},
        "maintenanceStatus": {"$ne": "out_of_service"},
    }
    if city and city.strip():
        rx = re.compile(re.escape(city.strip()), re.IGNORECASE)
        query["$or"] = [{"hotelCity": rx}, {"hotelAddress": rx}, {"hotelName": rx}]

    out = []
    for r in db["rooms"].find(query).sort("pricePerNight", 1):
        cap = r.get("maxGuests") or 4
        if cap < int(guests):
            continue
        if not _room_is_free(db, r, check_in, check_out):
            continue
        price = r.get("pricePerNight", 0)
        out.append({
            "room_id": str(r["_id"]),
            "hotel_name": r.get("hotelName") or "SmartStayX Partner Hotel",
            "city": r.get("hotelCity") or "",
            "room_type": r.get("roomType", "Suite"),
            "price_per_night": price,
            "total_for_stay": price * nights,
            "currency": HOTEL["currency"],
            "max_guests": cap,
            "amenities": (r.get("amenities") or [])[:5],
        })
        if len(out) >= 8:
            break

    if not out:
        return {"available": [], "message": "No SmartStayX rooms available for those dates/guests/city."}
    return {"nights": nights, "available": out}


def book_room(guest_name, phone, room_type, check_in, check_out, guests, hotel_name=""):
    _, _, nights = _check_dates(check_in, check_out)
    db = get_db()
    query = {
        "isAvailable": {"$ne": False},
        "maintenanceStatus": {"$ne": "out_of_service"},
        "roomType": re.compile(f"^{re.escape(room_type.strip())}$", re.IGNORECASE),
    }
    if hotel_name and hotel_name.strip():
        query["hotelName"] = re.compile(re.escape(hotel_name.strip()), re.IGNORECASE)

    candidates = list(db["rooms"].find(query).sort("pricePerNight", 1))
    if not candidates:
        raise ValueError("Unknown room type. Use search_rooms first to see available SmartStayX rooms.")

    chosen = None
    for r in candidates:
        cap = r.get("maxGuests") or 4
        if int(guests) <= cap and _room_is_free(db, r, check_in, check_out):
            chosen = r
            break

    if not chosen:
        raise ValueError("Sorry, that room type is sold out or does not fit the guest count for those dates.")

    ref = _new_ref()
    total = chosen.get("pricePerNight", 0) * nights
    db["chatbot_bookings"].insert_one({
        "_id": ref,
        "ref": ref,
        "room_id": str(chosen["_id"]),
        "hotel_name": chosen.get("hotelName") or "SmartStayX Partner Hotel",
        "city": chosen.get("hotelCity") or "",
        "guest_name": guest_name,
        "phone": phone,
        "room_type": chosen.get("roomType", room_type),
        "check_in": check_in,
        "check_out": check_out,
        "guests": int(guests),
        "total_price": total,
        "status": "confirmed",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {
        "status": "confirmed",
        "booking_ref": ref,
        "hotel_name": chosen.get("hotelName") or "SmartStayX Partner Hotel",
        "city": chosen.get("hotelCity") or "",
        "room_type": chosen.get("roomType", room_type),
        "check_in": check_in,
        "check_out": check_out,
        "nights": nights,
        "total_price": total,
        "currency": HOTEL["currency"],
    }


def get_booking(booking_ref, phone):
    db = get_db()
    b = dict(_find_booking(db, booking_ref, phone))
    b.pop("_id", None)
    b.pop("phone", None)
    return b


def modify_booking(booking_ref, phone, new_check_in, new_check_out):
    _, _, nights = _check_dates(new_check_in, new_check_out)
    db = get_db()
    b = _find_booking(db, booking_ref, phone)
    if b["status"] != "confirmed":
        raise ValueError("Only confirmed bookings can be changed.")

    room = None
    if b.get("room_id"):
        from bson import ObjectId
        try:
            room = db["rooms"].find_one({"_id": ObjectId(b["room_id"])})
        except Exception:
            room = None
    if room and not _room_is_free(db, room, new_check_in, new_check_out, b["ref"]):
        raise ValueError("That room is not available on the new dates.")

    price = room.get("pricePerNight", 0) if room else round(b["total_price"] / max(1, (datetime.strptime(b["check_out"], "%Y-%m-%d") - datetime.strptime(b["check_in"], "%Y-%m-%d")).days))
    total = price * nights
    db["chatbot_bookings"].update_one(
        {"_id": b["ref"]},
        {"$set": {"check_in": new_check_in, "check_out": new_check_out, "total_price": total}},
    )
    return {
        "status": "updated",
        "booking_ref": b["ref"],
        "check_in": new_check_in,
        "check_out": new_check_out,
        "nights": nights,
        "new_total_price": total,
        "currency": HOTEL["currency"],
    }


def cancel_booking(booking_ref, phone):
    db = get_db()
    b = _find_booking(db, booking_ref, phone)
    if b["status"] == "cancelled":
        raise ValueError("This booking is already cancelled.")
    db["chatbot_bookings"].update_one({"_id": b["ref"]}, {"$set": {"status": "cancelled"}})
    return {
        "status": "cancelled",
        "booking_ref": b["ref"],
        "note": "Free cancellation up to 24 hours before check-in.",
    }


def create_service_request(booking_ref, phone, category, details):
    if category not in ("room_service", "housekeeping", "maintenance", "other"):
        raise ValueError("category must be room_service, housekeeping, maintenance or other")
    db = get_db()
    b = _find_booking(db, booking_ref, phone)
    res = db["chatbot_service_requests"].insert_one({
        "booking_ref": b["ref"],
        "category": category,
        "details": details,
        "status": "open",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {
        "status": "request_sent",
        "request_id": str(res.inserted_id),
        "message": "Our SmartStayX concierge team has been notified.",
    }


def get_recommendations(category, preference=""):
    from chat_store import query_recommendations
    return {"recommendations": query_recommendations(category=category, preference=preference)}


# ---------- tell the AI what tools exist ----------
def _tool(name, description, props, required):
    return {"type": "function", "function": {
        "name": name, "description": description,
        "parameters": {"type": "object", "properties": props, "required": required}}}


_S = lambda d: {"type": "string", "description": d}
_DATE = lambda d: {"type": "string", "description": d + " Format YYYY-MM-DD"}

TOOL_SCHEMAS = [
    _tool("list_hotels", "List SmartStayX partner hotels, optionally filtered by city or country.",
          {"city": _S("Optional city, country, or hotel name filter")}, []),
    _tool("search_rooms", "Find available SmartStayX rooms and prices for dates, guest count, and optional city.",
          {"check_in": _DATE("Check-in date."), "check_out": _DATE("Check-out date."),
           "guests": {"type": "integer"}, "city": _S("Optional city filter, e.g. Dubai, Galle, Bangkok")},
          ["check_in", "check_out", "guests"]),
    _tool("book_room", "Create a SmartStayX booking. Only call after the guest confirmed all details.",
          {"guest_name": _S("Full name"), "phone": _S("Phone number"),
           "room_type": _S("Exact room_type from search_rooms"),
           "hotel_name": _S("Hotel name from search_rooms"),
           "check_in": _DATE("Check-in."), "check_out": _DATE("Check-out."),
           "guests": {"type": "integer"}},
          ["guest_name", "phone", "room_type", "check_in", "check_out", "guests"]),
    _tool("get_booking", "Look up an existing SmartStayX booking.",
          {"booking_ref": _S("Booking reference like SXAB12CD"), "phone": _S("Phone used for booking")},
          ["booking_ref", "phone"]),
    _tool("modify_booking", "Change the dates of an existing SmartStayX booking.",
          {"booking_ref": _S("Booking reference"), "phone": _S("Phone used for booking"),
           "new_check_in": _DATE("New check-in."), "new_check_out": _DATE("New check-out.")},
          ["booking_ref", "phone", "new_check_in", "new_check_out"]),
    _tool("cancel_booking", "Cancel a SmartStayX booking. Only after the guest clearly confirmed.",
          {"booking_ref": _S("Booking reference"), "phone": _S("Phone used for booking")},
          ["booking_ref", "phone"]),
    _tool("create_service_request", "Send a request to hotel staff (room service, housekeeping, maintenance).",
          {"booking_ref": _S("Booking reference"), "phone": _S("Phone used for booking"),
           "category": {"type": "string", "enum": ["room_service", "housekeeping", "maintenance", "other"]},
           "details": _S("What the guest needs, incl. room number if given")},
          ["booking_ref", "phone", "category", "details"]),
    _tool("get_recommendations", "Suggest SmartStayX destinations, dining, amenities, or activities.",
          {"category": {"type": "string", "enum": ["attraction", "restaurant", "amenity", "activity", "any"]},
           "preference": _S("Guest interests, e.g. 'luxury beach quiet'")}, ["category"]),
]

TOOL_FUNCTIONS = {
    "list_hotels": list_hotels,
    "search_rooms": search_rooms,
    "book_room": book_room,
    "get_booking": get_booking,
    "modify_booking": modify_booking,
    "cancel_booking": cancel_booking,
    "create_service_request": create_service_request,
    "get_recommendations": get_recommendations,
}
