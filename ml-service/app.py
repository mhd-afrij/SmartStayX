from flask import Flask, jsonify, request

app = Flask(__name__)


@app.get("/health")
def health():
    return jsonify({"status": "ok", "service": "ml-service"})


@app.post("/api/ml/dynamic-pricing")
def dynamic_pricing():
    data = request.get_json(silent=True) or {}
    base_price = float(data.get("basePrice", 100))
    occupancy_rate = float(data.get("occupancyRate", 0.5))
    lead_days = int(data.get("leadDays", 14))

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
    data = request.get_json(silent=True) or {}
    candidates = data.get("candidates", [])
    preferred_amenities = set(data.get("amenities", []))

    scored = []
    for item in candidates:
        amenities = set(item.get("amenities", []))
        overlap = len(preferred_amenities & amenities)
        rating = float(item.get("rating", 4.0))
        score = round(rating * 0.7 + overlap * 0.5, 2)
        scored.append({**item, "mlScore": score})

    scored.sort(key=lambda x: x["mlScore"], reverse=True)
    return jsonify({"recommendations": scored})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001)
