"""Prepare the Kaggle Hotel Booking Demand CSV for SmartStayX ML experiments.

This script never connects to MongoDB. It writes cleaned CSVs and a manifest.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd

REQUIRED = {
    "hotel", "is_canceled", "lead_time", "arrival_date_year",
    "arrival_date_month", "arrival_date_day_of_month",
    "stays_in_weekend_nights", "stays_in_week_nights", "adults",
    "children", "babies", "meal", "market_segment",
    "distribution_channel", "is_repeated_guest", "previous_cancellations",
    "previous_bookings_not_canceled", "reserved_room_type",
    "assigned_room_type", "booking_changes", "deposit_type",
    "customer_type", "adr",
}
MONTHS = {
    name: i for i, name in enumerate(
        ["January", "February", "March", "April", "May", "June",
         "July", "August", "September", "October", "November", "December"], 1
    )
}
FEATURES = [
    "hotel", "lead_time", "arrival_day_of_week", "arrival_month",
    "stays_in_weekend_nights", "stays_in_week_nights", "adults",
    "children", "babies", "meal", "market_segment",
    "distribution_channel", "is_repeated_guest", "previous_cancellations",
    "previous_bookings_not_canceled", "reserved_room_type",
    "booking_changes", "deposit_type", "customer_type", "adr",
]


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def prepare(source: Path, output_dir: Path) -> dict:
    frame = pd.read_csv(source)
    missing = sorted(REQUIRED - set(frame.columns))
    if missing:
        raise ValueError(f"Dataset is missing required columns: {missing}")

    input_rows = len(frame)
    # Explicitly exclude post-booking outcome/status columns from model features.
    # Country/agent/company and reservation status are not required for this pipeline.
    data = frame.copy()
    data["arrival_date_month_num"] = data["arrival_date_month"].map(MONTHS)
    if data["arrival_date_month_num"].isna().any():
        bad = sorted(data.loc[data["arrival_date_month_num"].isna(), "arrival_date_month"].astype(str).unique())
        raise ValueError(f"Unknown arrival month values: {bad}")

    data["arrival_date"] = pd.to_datetime(
        {
            "year": pd.to_numeric(data["arrival_date_year"], errors="coerce"),
            "month": data["arrival_date_month_num"],
            "day": pd.to_numeric(data["arrival_date_day_of_month"], errors="coerce"),
        },
        errors="coerce",
    )
    data["lead_time"] = pd.to_numeric(data["lead_time"], errors="coerce")
    data["adr"] = pd.to_numeric(data["adr"], errors="coerce")
    data["is_canceled"] = pd.to_numeric(data["is_canceled"], errors="coerce")
    data["arrival_day_of_week"] = data["arrival_date"].dt.dayofweek
    data["arrival_month"] = data["arrival_date"].dt.month

    numeric_nonnegative = [
        "lead_time", "adr", "stays_in_weekend_nights", "stays_in_week_nights",
        "adults", "children", "babies", "previous_cancellations",
        "previous_bookings_not_canceled", "booking_changes",
    ]
    for col in numeric_nonnegative:
        data[col] = pd.to_numeric(data[col], errors="coerce")
    valid = (
        data["arrival_date"].notna()
        & data["is_canceled"].isin([0, 1])
        & data["lead_time"].ge(0)
        & data["adr"].ge(0)
        & data[numeric_nonnegative].notna().all(axis=1)
    )
    data = data.loc[valid].copy()

    # Infer reservation creation date for chronological splitting; it is an estimate.
    data["booking_created_date_estimate"] = (
        data["arrival_date"] - pd.to_timedelta(data["lead_time"], unit="D")
    )

    # Keep only non-identifying analytical fields. Never export guest identifiers,
    # names, email addresses, phone numbers, agent IDs or company IDs.
    clean = data[
        FEATURES + [
            "is_canceled", "arrival_date", "booking_created_date_estimate",
        ]
    ].copy()
    clean["source_dataset"] = "hotel_booking_demand"
    clean["dataset_version"] = "kaggle-jessemostipak-hotel-booking-demand"
    clean["training_only"] = True

    # Daily arrivals are a demand-count target, NOT occupancy: inventory snapshots
    # are not supplied by the source dataset.
    daily = (
        clean.groupby(["hotel", "arrival_date"], as_index=False)
        .size()
        .rename(columns={"size": "arrival_booking_count"})
        .sort_values(["hotel", "arrival_date"])
    )
    daily["source_dataset"] = "hotel_booking_demand"
    daily["training_only"] = True

    output_dir.mkdir(parents=True, exist_ok=True)
    clean_path = output_dir / "hotel_booking_demand_clean.csv"
    daily_path = output_dir / "hotel_booking_daily_demand.csv"
    clean.to_csv(clean_path, index=False)
    daily.to_csv(daily_path, index=False)

    manifest = {
        "source_file": source.name,
        "source_sha256": sha256_file(source),
        "source_rows": int(input_rows),
        "clean_rows": int(len(clean)),
        "rejected_rows": int(input_rows - len(clean)),
        "daily_demand_rows": int(len(daily)),
        "date_min": clean["arrival_date"].min().date().isoformat() if len(clean) else None,
        "date_max": clean["arrival_date"].max().date().isoformat() if len(clean) else None,
        "cancellation_rate": float(clean["is_canceled"].mean()) if len(clean) else None,
        "hotel_types": sorted(clean["hotel"].dropna().astype(str).unique().tolist()),
        "pii_policy": "No guest names, email, phone, agent ID, company ID or direct identifiers exported.",
        "demand_target": "Daily arrival booking count; not occupancy.",
        "training_only": True,
    }
    (output_dir / "dataset_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path, help="Path to Kaggle hotel_bookings.csv")
    parser.add_argument("--output-dir", type=Path, default=Path("data/processed"))
    args = parser.parse_args()
    result = prepare(args.input, args.output_dir)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
