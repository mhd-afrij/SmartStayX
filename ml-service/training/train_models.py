"""Train and save scikit-learn hospitality models into ml-service/artifacts/."""

from __future__ import annotations

import json
import math
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import mean_absolute_error, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"


def _train_dynamic_pricing(rng: np.random.Generator) -> tuple[GradientBoostingRegressor, dict]:
    n = 2000
    occupancy = rng.uniform(0.05, 0.98, n)
    lead_days = rng.integers(0, 120, n)
    day_of_week = rng.integers(0, 7, n)
    month = rng.integers(1, 13, n)
    nights = rng.integers(1, 15, n)
    is_weekend = ((day_of_week == 4) | (day_of_week == 5)).astype(float)

    seasonal = 1.0 + 0.10 * np.sin((month - 1) * (2 * math.pi / 12))
    demand_effect = np.where(occupancy >= 0.8, 0.25, np.where(occupancy >= 0.6, 0.10, np.where(occupancy < 0.3, -0.10, 0.0)))
    last_minute = np.where(lead_days <= 3, 0.10, np.where(lead_days > 60, -0.05, 0.0))
    weekend_boost = is_weekend * 0.12
    long_stay_disc = np.where(nights >= 7, -0.06, 0.0)

    multiplier = np.clip(
        seasonal + demand_effect + last_minute + weekend_boost + long_stay_disc + rng.normal(0, 0.02, n),
        0.75,
        1.65,
    )
    X = np.column_stack([occupancy, lead_days, day_of_week, month, nights, is_weekend])
    X_train, X_test, y_train, y_test = train_test_split(X, multiplier, test_size=0.2, random_state=42)

    model = GradientBoostingRegressor(n_estimators=120, max_depth=3, random_state=42)
    model.fit(X_train, y_train)
    mae = float(mean_absolute_error(y_test, model.predict(X_test)))
    return model, {"mae": round(mae, 4), "samples": n}


def _train_cancellation_risk(rng: np.random.Generator) -> tuple[Pipeline, dict]:
    n = 2000
    lead_days = rng.integers(0, 120, n)
    nights = rng.integers(1, 15, n)
    is_paid = rng.integers(0, 2, n)
    is_card = rng.integers(0, 2, n)
    guests = rng.integers(1, 6, n)
    price_per_night = rng.uniform(50, 800, n)
    prior_cancels = rng.integers(0, 4, n)

    logit = (
        -1.8
        + 0.022 * lead_days
        - 1.6 * is_paid
        - 0.35 * is_card
        + 0.08 * nights
        + 0.65 * prior_cancels
        + 0.0008 * price_per_night
        + rng.normal(0, 0.35, n)
    )
    probs = 1.0 / (1.0 + np.exp(-logit))
    y = (probs >= 0.5).astype(int)

    X = np.column_stack([lead_days, nights, is_paid, is_card, guests, price_per_night, prior_cancels])
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    pipe = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=500, random_state=42))])
    pipe.fit(X_train, y_train)
    auc = float(roc_auc_score(y_test, pipe.predict_proba(X_test)[:, 1]))
    return pipe, {"roc_auc": round(auc, 4), "samples": n}


def _train_demand_forecast(rng: np.random.Generator) -> tuple[GradientBoostingRegressor, dict]:
    n = 2000
    recent_occ = rng.uniform(0.10, 0.95, n)
    day_of_week = rng.integers(0, 7, n)
    month = rng.integers(1, 13, n)
    horizon_day = rng.integers(1, 31, n)
    price_ratio = rng.uniform(0.7, 1.4, n)
    is_weekend = ((day_of_week == 4) | (day_of_week == 5)).astype(float)

    seasonal = 0.08 * np.sin((month - 1) * (2 * math.pi / 12))
    target_occ = np.clip(
        0.72 * recent_occ
        + 0.14 * is_weekend
        + seasonal
        - 0.12 * (price_ratio - 1.0)
        + 0.18
        + rng.normal(0, 0.03, n),
        0.05,
        0.98,
    )
    X = np.column_stack([recent_occ, day_of_week, month, horizon_day, price_ratio, is_weekend])
    X_train, X_test, y_train, y_test = train_test_split(X, target_occ, test_size=0.2, random_state=42)

    model = GradientBoostingRegressor(n_estimators=100, max_depth=3, random_state=42)
    model.fit(X_train, y_train)
    mae = float(mean_absolute_error(y_test, model.predict(X_test)))
    return model, {"mae": round(mae, 4), "samples": n}


def train_all(output_dir: Path | None = None) -> dict:
    target_dir = output_dir or ARTIFACTS_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(42)

    pricing_model, pricing_metrics = _train_dynamic_pricing(rng)
    cancel_model, cancel_metrics = _train_cancellation_risk(rng)
    demand_model, demand_metrics = _train_demand_forecast(rng)

    joblib.dump(pricing_model, target_dir / "dynamic_pricing_model.joblib")
    joblib.dump(cancel_model, target_dir / "cancellation_risk_model.joblib")
    joblib.dump(demand_model, target_dir / "demand_forecast_model.joblib")

    metrics = {
        "dynamic_pricing": pricing_metrics,
        "cancellation_risk": cancel_metrics,
        "demand_forecast": demand_metrics,
    }
    (target_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


if __name__ == "__main__":
    summary = train_all()
    print("Trained ML artifacts:", json.dumps(summary))
