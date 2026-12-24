import hmac
import math
import os
from flask import Flask, jsonify, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024  # 256 KB cap on prediction payloads

MAX_CANDIDATES = 100
MAX_AMENITIES = 50


def _require_finite_float(value, field, *, minimum=None, maximum=None):
    if isinstance(value, bool):
        raise ValueError(f"{field} must be a number")
    try:
        num = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be a number")
    if not math.isfinite(num):
        raise ValueError(f"{field} must be finite")
    if minimum is not None and num < minimum:
        raise ValueError(f"{field} must be >= {minimum}")
    if maximum is not None and num > maximum:
        raise ValueError(f"{field} must be <= {maximum}")
    return num


def _require_int(value, field, *, minimum=None, maximum=None):
    if isinstance(value, bool) or isinstance(value, float):
        raise ValueError(f"{field} must be an integer")
    try:
        num = int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be an integer")
    if minimum is not None and num < minimum:
        raise ValueError(f"{field} must be >= {minimum}")
    if maximum is not None and num > maximum:
        raise ValueError(f"{field} must be <= {maximum}")
    return num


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
    return jsonify({"status": "ok", "service": "ml-service"})


@app.post("/api/ml/dynamic-pricing")
def dynamic_pricing():
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    if not isinstance(data, dict):
        return jsonify({"error": "JSON object body is required"}), 400

    try:
        base_price = _require_finite_float(data.get("basePrice", 100), "basePrice", minimum=0.0, maximum=100000.0)
        occupancy_rate = _require_finite_float(data.get("occupancyRate", 0.5), "occupancyRate", minimum=0.0, maximum=1.0)
        lead_days = _require_int(data.get("leadDays", 14), "leadDays", minimum=0, maximum=3650)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    demand_multiplier = 1.0
    if occupancy_rate >= 0.8:
        demand_multiplier += 0.25
    elif occupancy_rate >= 0.6:
        demand_multiplier += 0.10
    elif occupancy_rate < 0.3:
        demand_multiplier -= 0.10

    if lead_days <= 3:
        demand_multiplier += 0.10

    suggested_price = round(max(20.0, base_price * demand_multiplier), 2)
    return jsonify({
        "basePrice": base_price,
        "occupancyRate": occupancy_rate,
        "leadDays": lead_days,
        "multiplier": round(demand_multiplier, 2),
        "suggestedPrice": suggested_price,
    })


@app.post("/api/ml/recommendations")
def recommendations():
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    if not isinstance(data, dict):
        return jsonify({"error": "JSON object body is required"}), 400

    candidates = data.get("candidates", [])
    amenities_raw = data.get("amenities", [])
    if not isinstance(candidates, list) or len(candidates) > MAX_CANDIDATES:
        return jsonify({"error": f"candidates must be a list of at most {MAX_CANDIDATES} items"}), 400
    if not isinstance(amenities_raw, list) or len(amenities_raw) > MAX_AMENITIES:
        return jsonify({"error": f"amenities must be a list of at most {MAX_AMENITIES} items"}), 400

    preferred_amenities = {str(a).strip() for a in amenities_raw if isinstance(a, str) and a.strip()}

    scored = []
    for item in candidates:
        if not isinstance(item, dict):
            return jsonify({"error": "Each candidate must be an object"}), 400
        item_amenities_raw = item.get("amenities", [])
        if not isinstance(item_amenities_raw, list) or len(item_amenities_raw) > MAX_AMENITIES:
            return jsonify({"error": "Candidate amenities must be a valid list"}), 400
        amenities = {str(a).strip() for a in item_amenities_raw if isinstance(a, str) and a.strip()}
        overlap = len(preferred_amenities & amenities)
        try:
            rating = _require_finite_float(item.get("rating", 4.0), "rating", minimum=0.0, maximum=5.0)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        score = round(rating * 0.7 + overlap * 0.5, 2)
        scored.append({**item, "mlScore": score})

    scored.sort(key=lambda x: x["mlScore"], reverse=True)
    return jsonify({"recommendations": scored})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001)
