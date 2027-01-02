"""Train historical-data experiments; does not replace production artifacts.

Cancellation features are limited to fields available at booking time.
Demand is daily arrival booking count, not occupancy or room availability.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score, brier_score_loss, f1_score,
    mean_absolute_error, mean_squared_error, precision_score,
    recall_score, roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[1]
CATEGORICAL = [
    "hotel", "meal", "market_segment", "distribution_channel",
    "reserved_room_type", "deposit_type", "customer_type",
]
NUMERIC = [
    "lead_time", "arrival_day_of_week", "arrival_month",
    "stays_in_weekend_nights", "stays_in_week_nights", "adults",
    "children", "babies", "is_repeated_guest", "previous_cancellations",
    "previous_bookings_not_canceled", "booking_changes", "adr",
]
FEATURES = CATEGORICAL + NUMERIC


def chronological_masks(dates: pd.Series):
    order = np.argsort(pd.to_datetime(dates).values)
    n = len(order)
    if n < 100:
        raise ValueError("At least 100 valid rows are required for a preliminary temporal experiment.")
    train_end, valid_end = int(n * .70), int(n * .85)
    train = np.zeros(n, dtype=bool); valid = np.zeros(n, dtype=bool); test = np.zeros(n, dtype=bool)
    train[order[:train_end]] = True
    valid[order[train_end:valid_end]] = True
    test[order[valid_end:]] = True
    return train, valid, test


def train_cancellation(frame: pd.DataFrame, output: Path) -> dict:
    data = frame.dropna(subset=["is_canceled", "booking_created_date_estimate"]).copy()
    y = data["is_canceled"].astype(int)
    tr, va, te = chronological_masks(data["booking_created_date_estimate"])
    if y[tr].nunique() < 2 or y[te].nunique() < 2:
        raise ValueError("Temporal train/test split must contain both cancellation classes.")
    prep = ColumnTransformer([
        ("cat", Pipeline([
            ("impute", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore")),
        ]), CATEGORICAL),
        ("num", Pipeline([
            ("impute", SimpleImputer(strategy="median")),
            ("scale", StandardScaler()),
        ]), NUMERIC),
    ])
    model = Pipeline([
        ("prep", prep),
        ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced")),
    ])
    model.fit(data.loc[tr, FEATURES], y[tr])
    probabilities = model.predict_proba(data.loc[te, FEATURES])[:, 1]
    predictions = (probabilities >= 0.5).astype(int)
    metrics = {
        "train_rows": int(tr.sum()), "validation_rows": int(va.sum()), "test_rows": int(te.sum()),
        "test_roc_auc": float(roc_auc_score(y[te], probabilities)),
        "test_pr_auc": float(average_precision_score(y[te], probabilities)),
        "test_brier": float(brier_score_loss(y[te], probabilities)),
        "test_f1_at_0_5": float(f1_score(y[te], predictions, zero_division=0)),
        "test_precision_at_0_5": float(precision_score(y[te], predictions, zero_division=0)),
        "test_recall_at_0_5": float(recall_score(y[te], predictions, zero_division=0)),
        "features": FEATURES,
        "target": "is_canceled",
        "split": "chronological by estimated booking-created date (arrival date minus lead_time)",
    }
    output.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, output / "historical_cancellation_model.joblib")
    return metrics


def train_daily_demand(path: Path, output: Path) -> dict:
    daily = pd.read_csv(path, parse_dates=["arrival_date"])
    results = {}
    models = {}
    for hotel, group in daily.groupby("hotel"):
        series = group.sort_values("arrival_date").set_index("arrival_date")["arrival_booking_count"].asfreq("D", fill_value=0)
        if len(series) < 90:
            results[str(hotel)] = {"status": "insufficient_history", "days": int(len(series))}
            continue
        df = pd.DataFrame({"y": series})
        df["dow"] = df.index.dayofweek
        df["month"] = df.index.month
        df["lag_1"] = df["y"].shift(1)
        df["lag_7"] = df["y"].shift(7)
        df["lag_28"] = df["y"].shift(28)
        df["roll_7"] = df["y"].shift(1).rolling(7).mean()
        df["roll_28"] = df["y"].shift(1).rolling(28).mean()
        df = df.dropna()
        if len(df) < 60:
            results[str(hotel)] = {"status": "insufficient_features", "rows": int(len(df))}
            continue
        split = int(len(df) * .8)
        xcols = ["dow", "month", "lag_1", "lag_7", "lag_28", "roll_7", "roll_28"]
        train, test = df.iloc[:split], df.iloc[split:]
        model = RandomForestRegressor(n_estimators=250, min_samples_leaf=3, random_state=42, n_jobs=-1)
        model.fit(train[xcols], train["y"])
        pred = np.maximum(0, model.predict(test[xcols]))
        naive = test["lag_7"].to_numpy()
        results[str(hotel)] = {
            "status": "trained", "train_days": int(len(train)), "test_days": int(len(test)),
            "model_mae": float(mean_absolute_error(test["y"], pred)),
            "model_rmse": float(mean_squared_error(test["y"], pred) ** .5),
            "seasonal_naive_7d_mae": float(mean_absolute_error(test["y"], naive)),
            "target": "daily arrival booking count; not occupancy",
        }
        models[str(hotel)] = model
    output.mkdir(parents=True, exist_ok=True)
    joblib.dump({"models": models, "feature_columns": ["dow", "month", "lag_1", "lag_7", "lag_28", "roll_7", "roll_28"]},
                output / "historical_demand_models.joblib")
    return results


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--clean-csv", required=True, type=Path)
    parser.add_argument("--daily-csv", required=True, type=Path)
    parser.add_argument("--output-dir", type=Path, default=ROOT / "artifacts" / "historical")
    args = parser.parse_args()
    clean = pd.read_csv(args.clean_csv, parse_dates=["arrival_date", "booking_created_date_estimate"])
    report = {
        "dataset": "Kaggle Hotel Booking Demand",
        "warning": "Experimental artifacts only. Existing production artifacts are not overwritten.",
        "cancellation": train_cancellation(clean, args.output_dir),
        "daily_demand": train_daily_demand(args.daily_csv, args.output_dir),
    }
    (args.output_dir / "historical_metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
