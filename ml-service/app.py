"""SmartStayX Machine Learning microservice (Flask + scikit-learn)."""

from __future__ import annotations

import hmac
import os
from datetime import date
from flask import Flask, jsonify, request

from services.predictors import (
    forecast_demand,
    loaded_models_status,
    predict_cancellation_risk,
    predict_dynamic_price,
    rank_recommendations,
)
from services.validation import require_finite_float, require_int

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024  # 256 KB cap on prediction payloads

MAX_CANDIDATES = 100
MAX_AMENITIES = 50


def _json_object():
    data = request.get_json(silent=True)
    if data is None:
        return {}
    if not isinstance(data, dict):
        return None
    return data


@app.before_request
def _verify_service_key():
    if request.path == "/health":
        return None
    expected = os.environ.get("ML_SERVICE_SECRET", "")
    app_env = os.environ.get("APP_ENV", "development").strip().lower()
    if not expected:
        if app_env in {"production", "prod", "staging"}:
            return jsonify({"error": "ML service is not configured"}), 503
        return None
    provided = request.headers.get("X-ML-Service-Key", "")
    if not provided or not hmac.compare_digest(provided, expected):
        return jsonify({"error": "Invalid ML service key"}), 401
    return None


@app.get("/health")
def health():
    return jsonify({"status": "ok", "service": "ml-service", "models": loaded_models_status()})


@app.post("/api/ml/dynamic-pricing")
def dynamic_pricing():
    data = _json_object()
    if data is None:
        return jsonify({"error": "JSON object body is required"}), 400

    try:
        base_price = require_finite_float(data.get("basePrice", 100), "basePrice", minimum=0.0, maximum=100000.0)
        occupancy_rate = require_finite_float(data.get("occupancyRate", 0.5), "occupancyRate", minimum=0.0, maximum=1.0)
        lead_days = require_int(data.get("leadDays", 14), "leadDays", minimum=0, maximum=3650)
        day_of_week = require_int(data.get("dayOfWeek", 2), "dayOfWeek", minimum=0, maximum=6)
        month = require_int(data.get("month", 6), "month", minimum=1, maximum=12)
        nights = require_int(data.get("nights", 2), "nights", minimum=1, maximum=90)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    return jsonify(
        predict_dynamic_price(
            base_price=base_price,
            occupancy_rate=occupancy_rate,
            lead_days=lead_days,
            day_of_week=day_of_week,
            month=month,
            nights=nights,
        )
    )


@app.post("/api/ml/recommendations")
def recommendations():
    data = _json_object()
    if data is None:
        return jsonify({"error": "JSON object body is required"}), 400

    candidates = data.get("candidates", [])
    amenities_raw = data.get("amenities", [])
    if not isinstance(candidates, list) or len(candidates) > MAX_CANDIDATES:
        return jsonify({"error": f"candidates must be a list of at most {MAX_CANDIDATES} items"}), 400
    if not isinstance(amenities_raw, list) or len(amenities_raw) > MAX_AMENITIES:
        return jsonify({"error": f"amenities must be a list of at most {MAX_AMENITIES} items"}), 400

    preferred_amenities = [str(a).strip() for a in amenities_raw if isinstance(a, str) and a.strip()]
    target_budget = None
    if data.get("targetBudget") is not None:
        try:
            target_budget = require_finite_float(data.get("targetBudget"), "targetBudget", minimum=0.0, maximum=100000.0)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    validated_candidates = []
    for item in candidates:
        if not isinstance(item, dict):
            return jsonify({"error": "Each candidate must be an object"}), 400
        item_amenities_raw = item.get("amenities", [])
        if not isinstance(item_amenities_raw, list) or len(item_amenities_raw) > MAX_AMENITIES:
            return jsonify({"error": "Candidate amenities must be a valid list"}), 400
        try:
            rating = require_finite_float(item.get("rating", 4.0), "rating", minimum=0.0, maximum=5.0)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        validated_candidates.append({**item, "rating": rating})

    ranked = rank_recommendations(
        candidates=validated_candidates,
        preferred_amenities=preferred_amenities,
        target_budget=target_budget,
    )
    return jsonify({"recommendations": ranked})


@app.post("/api/ml/cancellation-risk")
def cancellation_risk():
    data = _json_object()
    if data is None:
        return jsonify({"error": "JSON object body is required"}), 400

    try:
        lead_days = require_int(data.get("leadDays", 7), "leadDays", minimum=0, maximum=3650)
        nights = require_int(data.get("nights", 2), "nights", minimum=1, maximum=90)
        guests = require_int(data.get("guests", 2), "guests", minimum=1, maximum=20)
        price_per_night = require_finite_float(data.get("pricePerNight", 150.0), "pricePerNight", minimum=0.0, maximum=100000.0)
        prior_cancellations = require_int(data.get("priorCancellations", 0), "priorCancellations", minimum=0, maximum=100)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    is_paid = bool(data.get("isPaid", False))
    is_card = str(data.get("paymentMethod", "card")).strip().lower() in {"card", "stripe"}
    return jsonify(
        predict_cancellation_risk(
            lead_days=lead_days,
            nights=nights,
            is_paid=is_paid,
            is_card=is_card,
            guests=guests,
            price_per_night=price_per_night,
            prior_cancellations=prior_cancellations,
        )
    )


@app.post("/api/ml/demand-forecast")
def demand_forecast():
    data = _json_object()
    if data is None:
        return jsonify({"error": "JSON object body is required"}), 400

    hotel_id = str(data.get("hotelId") or "default")[:64]
    try:
        recent_occ = require_finite_float(data.get("recentOccupancy", 0.55), "recentOccupancy", minimum=0.0, maximum=1.0)
        avg_rate = require_finite_float(data.get("avgNightlyRate", 180.0), "avgNightlyRate", minimum=0.0, maximum=100000.0)
        horizon_days = require_int(data.get("horizonDays", 7), "horizonDays", minimum=1, maximum=30)
        price_ratio = require_finite_float(data.get("priceRatio", 1.0), "priceRatio", minimum=0.5, maximum=2.0)
        total_rooms = require_int(data.get("totalRooms", 10), "totalRooms", minimum=1, maximum=2000)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    start_dt = None
    if data.get("startDate"):
        try:
            start_dt = date.fromisoformat(str(data["startDate"])[:10])
        except ValueError:
            return jsonify({"error": "startDate must be YYYY-MM-DD"}), 400

    return jsonify(
        forecast_demand(
            hotel_id=hotel_id,
            recent_occupancy=recent_occ,
            avg_nightly_rate=avg_rate,
            horizon_days=horizon_days,
            price_ratio=price_ratio,
            total_rooms=total_rooms,
            start_date=start_dt,
        )
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001)
