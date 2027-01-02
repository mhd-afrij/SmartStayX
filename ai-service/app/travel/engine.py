"""Modular AI Travel Engine: preference analysis, route planning, budget estimation, schedule validation, and assistant."""

from __future__ import annotations

import math
import re
from datetime import date, timedelta
from typing import Any

from app.travel.schemas import (
    AttractionInput,
    BudgetBreakdown,
    ItineraryActivity,
    ScheduleValidationResponse,
    TravelAssistantRequest,
    TravelAssistantResponse,
    TravelGenerateRequest,
    TravelItineraryResponse,
    TravelOptimizeRequest,
    TravelOptimizeResponse,
    TravelRecommendationsRequest,
    TravelRecommendationsResponse,
)

_SLOTS = (
    ("morning", "09:00", 120),
    ("late-morning", "11:30", 90),
    ("lunch", "13:15", 75),
    ("afternoon", "15:00", 120),
    ("evening", "18:30", 90),
)

_STYLE_DAILY_LIMIT = {
    "relaxed": 2,
    "luxury": 3,
    "family-friendly": 3,
    "budget-friendly": 3,
    "balanced": 4,
    "adventure-focused": 5,
    "adventure": 5,
}


def haversine_km(lat1: float | None, lng1: float | None, lat2: float | None, lng2: float | None) -> float:
    if None in (lat1, lng1, lat2, lng2):
        return 0.0
    if not all(math.isfinite(v) for v in (lat1, lng1, lat2, lng2)):  # type: ignore[arg-type]
        return 0.0
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)  # type: ignore[arg-type]
    dp = math.radians(lat2 - lat1)  # type: ignore[arg-type]
    dl = math.radians(lng2 - lng1)  # type: ignore[arg-type]
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def analyze_preferences(interests: list[str], travel_style: str) -> dict[str, Any]:
    style = (travel_style or "balanced").strip().lower()
    per_day = _STYLE_DAILY_LIMIT.get(style, 4)
    normalized_interests = [i.strip().lower() for i in interests if str(i).strip()]
    return {"style": style, "per_day": per_day, "interests": normalized_interests}


def recommend_attractions(req: TravelRecommendationsRequest) -> TravelRecommendationsResponse:
    prefs = analyze_preferences(req.interests, "balanced")
    interest_set = set(prefs["interests"])

    def score(item: AttractionInput) -> tuple[float, float]:
        cats = {c.lower() for c in item.categories} | {item.category.lower()}
        match = float(len(cats & interest_set))
        return (match, item.rating)

    ranked = sorted(req.attractions, key=score, reverse=True)
    return TravelRecommendationsResponse(destination=req.destination, recommendations=ranked[:20])


def _parse_minutes(hhmm: str) -> int | None:
    m = re.match(r"^(\d{1,2}):(\d{2})$", str(hhmm or "").strip())
    if not m:
        return None
    h, mins = int(m.group(1)), int(m.group(2))
    if h > 23 or mins > 59:
        return None
    return h * 60 + mins


def validate_schedule(items: list[dict[str, Any]]) -> ScheduleValidationResponse:
    conflicts: list[str] = []
    warnings: list[str] = []
    by_day: dict[int, list[tuple[int, int, str]]] = {}

    for item in items:
        day = int(item.get("day") or 1)
        title = str(item.get("title") or "Activity")
        start = _parse_minutes(str(item.get("time") or ""))
        duration = max(15, int(item.get("durationMinutes") or 60))
        if start is None:
            warnings.append(f"Day {day}: '{title}' has invalid time '{item.get('time')}'")
            continue
        if item.get("lat") is None or item.get("lng") is None:
            warnings.append(f"Day {day}: '{title}' coordinates unknown")
        end = start + duration
        for prev_start, prev_end, prev_title in by_day.get(day, []):
            if start < prev_end and end > prev_start:
                conflicts.append(f"Day {day}: '{title}' overlaps with '{prev_title}'")
        by_day.setdefault(day, []).append((start, end, title))

    return ScheduleValidationResponse(valid=len(conflicts) == 0, conflicts=conflicts, warnings=warnings)


def estimate_budget(
    *,
    items: list[ItineraryActivity],
    days: int,
    travelers: int,
    currency: str,
    budget_total: float,
    verified_lodging_total: float = 0.0,
) -> BudgetBreakdown:
    tickets = round(sum(max(0.0, i.estimatedCost) for i in items), 2)
    transport = round(sum(max(0.0, i.travelDistanceKm) * 0.8 for i in items) + days * 12.0, 2)
    food = round(days * travelers * 35.0, 2)
    activities = round(days * travelers * 20.0, 2)
    accommodation = round(verified_lodging_total, 2) if verified_lodging_total > 0 else round(days * 140.0, 2)
    shopping = round(days * 15.0, 2)
    other = round(days * 10.0, 2)

    estimated_total = round(accommodation + food + tickets + activities + transport + shopping + other, 2)
    per_person = round(estimated_total / max(1, travelers), 2)
    daily_cost = round(estimated_total / max(1, days), 2)
    remaining = round(budget_total - estimated_total, 2) if budget_total > 0 else None

    return BudgetBreakdown(
        currency=currency or "USD",
        estimatedTotal=estimated_total,
        verifiedLodgingTotal=round(verified_lodging_total, 2),
        costPerPerson=per_person,
        dailyCost=daily_cost,
        budgetRemaining=remaining,
        isEstimate=True,
        categories={
            "accommodation": accommodation,
            "food": food,
            "attractionTickets": tickets,
            "activities": activities,
            "transportation": transport,
            "shopping": shopping,
            "other": other,
        },
    )


def _apply_route_metrics(
    items: list[ItineraryActivity],
    *,
    hotel_lat: float | None,
    hotel_lng: float | None,
    transport_mode: str,
) -> list[ItineraryActivity]:
    updated: list[ItineraryActivity] = []
    by_day: dict[int, list[ItineraryActivity]] = {}
    for item in items:
        by_day.setdefault(item.day, []).append(item)

    for day in sorted(by_day):
        prev_lat, prev_lng = hotel_lat, hotel_lng
        day_items = sorted(by_day[day], key=lambda x: (_parse_minutes(x.time) or 0, x.order))
        for idx, act in enumerate(day_items):
            dist = haversine_km(prev_lat, prev_lng, act.lat, act.lng)
            mins = max(5, int(round(dist * 2.5))) if dist > 0 else 0
            updated.append(
                act.model_copy(
                    update={
                        "order": idx,
                        "transportMode": transport_mode,
                        "travelDistanceKm": dist,
                        "travelDurationMinutes": mins,
                    }
                )
            )
            if act.lat is not None and act.lng is not None:
                prev_lat, prev_lng = act.lat, act.lng
    return updated


def optimize_itinerary(req: TravelOptimizeRequest) -> TravelOptimizeResponse:
    parsed = [ItineraryActivity(**{**row, "title": str(row.get("title") or "Stop")}) for row in req.items]
    by_day: dict[int, list[ItineraryActivity]] = {}
    for item in parsed:
        by_day.setdefault(item.day, []).append(item)

    ordered: list[ItineraryActivity] = []
    for day in sorted(by_day):
        remaining = list(by_day[day])
        cur_lat, cur_lng = req.hotel_lat, req.hotel_lng
        slot_idx = 0
        while remaining:
            if cur_lat is not None and cur_lng is not None:
                best_idx = min(
                    range(len(remaining)),
                    key=lambda idx: haversine_km(cur_lat, cur_lng, remaining[idx].lat, remaining[idx].lng),
                )
            else:
                best_idx = 0
            picked = remaining.pop(best_idx)
            if slot_idx < len(_SLOTS):
                slot_name, slot_time, slot_dur = _SLOTS[slot_idx]
            else:
                extra = slot_idx - len(_SLOTS) + 1
                extra_min = min(20 * 60 + extra * 90, 23 * 60)
                slot_name = "evening"
                slot_time = f"{extra_min // 60:02d}:{extra_min % 60:02d}"
                slot_dur = 60
            ordered.append(picked.model_copy(update={"slot": slot_name, "time": slot_time, "durationMinutes": slot_dur}))
            if picked.lat is not None and picked.lng is not None:
                cur_lat, cur_lng = picked.lat, picked.lng
            slot_idx += 1

    with_metrics = _apply_route_metrics(
        ordered,
        hotel_lat=req.hotel_lat,
        hotel_lng=req.hotel_lng,
        transport_mode=req.transport_preference,
    )
    total_dist = round(sum(i.travelDistanceKm for i in with_metrics), 2)
    return TravelOptimizeResponse(items=with_metrics, total_distance_km=total_dist)


def generate_structured_itinerary(req: TravelGenerateRequest) -> TravelItineraryResponse:
    prefs = analyze_preferences(req.interests, req.travel_style)
    if not req.attractions:
        return TravelItineraryResponse(
            destination=req.destination,
            days=req.days,
            travel_style=prefs["style"],
            items=[],
            budget=estimate_budget(
                items=[],
                days=req.days,
                travelers=req.adults + req.children,
                currency=req.currency,
                budget_total=req.budget_total,
                verified_lodging_total=req.verified_lodging_total,
            ),
            warnings=["No verified attraction records supplied for this destination."],
        )

    rec = recommend_attractions(
        TravelRecommendationsRequest(
            destination=req.destination,
            interests=req.interests,
            budget_total=req.budget_total,
            currency=req.currency,
            attractions=req.attractions,
        )
    )
    pool = rec.recommendations
    start_dt: date | None = None
    try:
        if req.start_date:
            start_dt = date.fromisoformat(req.start_date[:10])
    except ValueError:
        start_dt = None

    items: list[ItineraryActivity] = []
    idx = 0
    for day in range(1, req.days + 1):
        day_date = (start_dt + timedelta(days=day - 1)).isoformat() if start_dt else ""
        for slot_i in range(min(prefs["per_day"], len(_SLOTS))):
            if idx >= len(pool):
                break
            att = pool[idx]
            idx += 1
            slot_name, slot_time, default_dur = _SLOTS[slot_i]
            items.append(
                ItineraryActivity(
                    day=day,
                    date=day_date,
                    order=slot_i,
                    type=att.category,
                    title=att.name,
                    address=att.address,
                    placeId=att.placeId,
                    rating=att.rating,
                    photoUrl=att.photoUrl,
                    lat=att.lat,
                    lng=att.lng,
                    slot=slot_name,
                    time=slot_time,
                    durationMinutes=att.estimatedVisitDuration or default_dur,
                    estimatedCost=att.estimatedCost,
                    currency=att.currency or req.currency,
                    openingHours=att.openingHours,
                    externalSource=att.externalSource,
                    verificationStatus=att.verificationStatus,
                )
            )

    routed = _apply_route_metrics(
        items,
        hotel_lat=req.hotel_lat,
        hotel_lng=req.hotel_lng,
        transport_mode=req.transport_preference,
    )
    validation = validate_schedule([i.model_dump() for i in routed])
    budget = estimate_budget(
        items=routed,
        days=req.days,
        travelers=req.adults + req.children,
        currency=req.currency,
        budget_total=req.budget_total,
        verified_lodging_total=req.verified_lodging_total,
    )
    return TravelItineraryResponse(
        destination=req.destination,
        days=req.days,
        travel_style=prefs["style"],
        items=routed,
        budget=budget,
        conflicts=validation.conflicts,
        warnings=validation.warnings,
    )


def run_travel_assistant(req: TravelAssistantRequest) -> TravelAssistantResponse:
    text = req.message.lower()
    items = [ItineraryActivity(**{**row, "title": str(row.get("title") or "Stop")}) for row in req.items]
    day_match = re.search(r"\bday\s*(\d+)\b", text)
    target_day = int(day_match.group(1)) if day_match else (2 if "tomorrow" in text else 1)

    if any(k in text for k in ("relax", "lighter", "fewer", "slow down")):
        day_items = [i for i in items if i.day == target_day]
        if len(day_items) > 2:
            kept_ids = {id(i) for i in day_items[:2]}
            new_items = [i for i in items if i.day != target_day or id(i) in kept_ids]
            return TravelAssistantResponse(
                reply=f"Made Day {target_day} more relaxing by keeping the top 2 stops and clearing later slots.",
                action="relax_day",
                target_day=target_day,
                mutated=True,
                updated_items=new_items,
            )
        return TravelAssistantResponse(reply=f"Day {target_day} already has {len(day_items)} stops.", action="relax_day", target_day=target_day)

    if any(k in text for k in ("reorganize", "optimize", "reorder", "route")):
        if "explain" in text:
            total_km = round(sum(i.travelDistanceKm for i in items), 2)
            return TravelAssistantResponse(
                reply=f"Your itinerary covers ~{total_km} km across {len(items)} stops, ordered by nearest proximity from your stay.",
                action="explain_route",
            )
        opt = optimize_itinerary(
            TravelOptimizeRequest(
                items=[i.model_dump() for i in items],
                hotel_lat=req.hotel_lat,
                hotel_lng=req.hotel_lng,
            )
        )
        return TravelAssistantResponse(
            reply=f"Reorganized stops by nearest proximity (~{opt.total_distance_km} km total).",
            action="reorder_day",
            target_day=target_day,
            mutated=True,
            updated_items=opt.items,
        )

    if any(k in text for k in ("reduce", "cheaper", "budget", "expense", "cost")):
        sorted_items = sorted(items, key=lambda x: x.estimatedCost, reverse=True)
        if sorted_items and sorted_items[0].estimatedCost > 0:
            removed = sorted_items[0]
            new_items = [i for i in items if i is not removed]
            return TravelAssistantResponse(
                reply=f"Removed highest-cost stop '{removed.title}' to reduce estimated expenses.",
                action="reduce_cost",
                mutated=True,
                updated_items=new_items,
            )

    if any(k in text for k in ("add", "nature", "culture", "family", "more")):
        existing_titles = {i.title.lower() for i in items}
        candidates = [a for a in req.attractions if a.name.lower() not in existing_titles]
        if candidates:
            pick = candidates[0]
            day_items = [i for i in items if i.day == target_day]
            used_times = {i.time for i in day_items}
            chosen_slot, chosen_time = next(
                ((s_name, s_time) for s_name, s_time, _ in _SLOTS if s_time not in used_times),
                ("evening", "20:30"),
            )
            new_act = ItineraryActivity(
                day=target_day,
                order=len(day_items),
                type=pick.category,
                title=pick.name,
                address=pick.address,
                placeId=pick.placeId,
                rating=pick.rating,
                photoUrl=pick.photoUrl,
                lat=pick.lat,
                lng=pick.lng,
                slot=chosen_slot,
                time=chosen_time,
                durationMinutes=pick.estimatedVisitDuration,
                estimatedCost=pick.estimatedCost,
                currency=req.currency,
                externalSource=pick.externalSource,
                verificationStatus=pick.verificationStatus,
            )
            return TravelAssistantResponse(
                reply=f"Added '{pick.name}' to Day {target_day}.",
                action="add_activity",
                target_day=target_day,
                mutated=True,
                updated_items=[*items, new_act],
            )

    return TravelAssistantResponse(
        reply=(
            f"I can help adjust your {req.destination or 'travel'} plan: try 'Make Day 2 more relaxing', "
            "'Reorganize Day 1', 'Reduce travel expenses', or 'Explain the route'."
        ),
        action="none",
    )
