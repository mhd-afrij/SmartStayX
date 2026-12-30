"""Model loading, feature engineering, and inference for SmartStayX ML endpoints."""

from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"


@lru_cache(maxsize=4)
def _load_artifact(filename: str) -> Any | None:
    path = ARTIFACTS_DIR / filename
    if not path.is_file():
        return None
    return joblib.load(path)


def loaded_models_status() -> dict[str, bool]:
    return {
        "dynamicPricing": (ARTIFACTS_DIR / "dynamic_pricing_model.joblib").is_file(),
        "cancellationRisk": (ARTIFACTS_DIR / "cancellation_risk_model.joblib").is_file(),
        "demandForecast": (ARTIFACTS_DIR / "demand_forecast_model.joblib").is_file(),
    }


def predict_dynamic_price(
    *,
    base_price: float,
    occupancy_rate: float,
    lead_days: int,
    day_of_week: int = 2,
    month: int = 6,
    nights: int = 2,
) -> dict[str, Any]:
    is_weekend = 1.0 if day_of_week in (4, 5) else 0.0
    model = _load_artifact("dynamic_pricing_model.joblib")
    if model is not None:
        features = np.array([[occupancy_rate, lead_days, day_of_week, month, nights, is_weekend]], dtype=float)
        multiplier = float(np.clip(model.predict(features)[0], 0.75, 1.65))
        mode = "sklearn"
    else:
        multiplier = 1.0
        if occupancy_rate >= 0.8:
            multiplier += 0.25
        elif occupancy_rate >= 0.6:
            multiplier += 0.10
        elif occupancy_rate < 0.3:
            multiplier -= 0.10
        if lead_days <= 3:
            multiplier += 0.10
        if is_weekend:
            multiplier += 0.12
        mode = "fallback"

    suggested_price = round(max(20.0, base_price * multiplier), 2)
    return {
        "basePrice": base_price,
        "occupancyRate": occupancy_rate,
        "leadDays": lead_days,
        "multiplier": round(multiplier, 2),
        "suggestedPrice": suggested_price,
        "modelMode": mode,
    }


def rank_recommendations(
    *,
    candidates: list[dict[str, Any]],
    preferred_amenities: list[str],
    target_budget: float | None = None,
) -> list[dict[str, Any]]:
    if not candidates:
        return []

    pref_text = " ".join(preferred_amenities).strip()
    cand_texts = [
        " ".join(str(a).strip() for a in (c.get("amenities") or []) if isinstance(a, str) and a.strip())
        for c in candidates
    ]

    similarities = np.zeros(len(candidates), dtype=float)
    if pref_text and any(cand_texts):
        vec = TfidfVectorizer(lowercase=True)
        matrix = vec.fit_transform([pref_text, *cand_texts])
        similarities = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    scored: list[dict[str, Any]] = []
    for idx, item in enumerate(candidates):
        rating = float(item.get("rating", 4.0))
        collab_boost = 0.8 if item.get("collabMatch") else 0.0
        budget_score = 0.0
        if target_budget and target_budget > 0 and isinstance(item.get("pricePerNight"), (int, float)):
            gap = abs(float(item["pricePerNight"]) - target_budget)
            budget_score = max(0.0, 1.0 - gap / max(target_budget, 1.0))

        sim = float(similarities[idx])
        score = round(rating * 0.65 + sim * 2.5 + budget_score * 0.8 + collab_boost, 3)
        scored.append({**item, "mlScore": score, "amenitySimilarity": round(sim, 3)})

    scored.sort(key=lambda x: x["mlScore"], reverse=True)
    return scored


def predict_cancellation_risk(
    *,
    lead_days: int,
    nights: int,
    is_paid: bool,
    is_card: bool,
    guests: int,
    price_per_night: float,
    prior_cancellations: int = 0,
) -> dict[str, Any]:
    model = _load_artifact("cancellation_risk_model.joblib")
    if model is not None:
        features = np.array(
            [[lead_days, nights, int(is_paid), int(is_card), guests, price_per_night, prior_cancellations]],
            dtype=float,
        )
        prob = float(np.clip(model.predict_proba(features)[0][1], 0.0, 1.0))
        mode = "sklearn"
    else:
        raw = 0.15 + (0.20 if lead_days > 30 else 0.0) + (0.15 if not is_paid else -0.10) + 0.12 * prior_cancellations
        prob = max(0.0, min(1.0, raw))
        mode = "fallback"

    risk_level = "High" if prob >= 0.65 else ("Medium" if prob >= 0.35 else "Low")
    return {
        "riskScore": round(prob, 4),
        "riskLevel": risk_level,
        "modelMode": mode,
    }


def forecast_demand(
    *,
    hotel_id: str,
    recent_occupancy: float,
    avg_nightly_rate: float,
    horizon_days: int = 7,
    price_ratio: float = 1.0,
    total_rooms: int = 10,
    start_date: date | None = None,
) -> dict[str, Any]:
    base_date = start_date or date.today()
    model = _load_artifact("demand_forecast_model.joblib")
    mode = "sklearn" if model is not None else "fallback"

    rows: list[dict[str, Any]] = []
    for offset in range(1, horizon_days + 1):
        d = base_date + timedelta(days=offset)
        dow = d.weekday()
        is_weekend = 1.0 if dow in (4, 5) else 0.0
        if model is not None:
            features = np.array([[recent_occupancy, dow, d.month, offset, price_ratio, is_weekend]], dtype=float)
            occ = float(np.clip(model.predict(features)[0], 0.05, 0.98))
        else:
            occ = max(0.05, min(0.98, recent_occupancy + (0.12 if is_weekend else 0.0)))

        expected_rooms = round(occ * total_rooms, 1)
        expected_revenue = round(expected_rooms * avg_nightly_rate * price_ratio, 2)
        rows.append(
            {
                "dayOffset": offset,
                "date": d.isoformat(),
                "predictedOccupancy": round(occ, 4),
                "expectedOccupiedRooms": expected_rooms,
                "predictedRevenue": expected_revenue,
            }
        )

    return {
        "hotelId": hotel_id,
        "horizonDays": horizon_days,
        "modelMode": mode,
        "forecast": rows,
    }
