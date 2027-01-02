from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pandas as pd

from data_pipeline.prepare_dataset import FEATURES, prepare
from training.train_historical import train_cancellation, train_daily_demand


def _make_sample_kaggle_csv(path: Path, n_rows: int = 160) -> None:
    rows = []
    for i in range(n_rows):
        day = (i % 28) + 1
        month = ["January", "February", "March", "April", "May", "June"][(i // 28) % 6]
        is_canceled = 1 if (i % 3 == 0) else 0
        rows.append(
            {
                "hotel": "City Hotel" if i % 2 == 0 else "Resort Hotel",
                "is_canceled": is_canceled,
                "lead_time": (i * 5) % 90,
                "arrival_date_year": 2016,
                "arrival_date_month": month,
                "arrival_date_day_of_month": day,
                "stays_in_weekend_nights": i % 3,
                "stays_in_week_nights": (i % 4) + 1,
                "adults": 2,
                "children": 0,
                "babies": 0,
                "meal": "BB",
                "market_segment": "Online TA",
                "distribution_channel": "TA/TO",
                "is_repeated_guest": 0,
                "previous_cancellations": 1 if is_canceled and i % 6 == 0 else 0,
                "previous_bookings_not_canceled": 0,
                "reserved_room_type": "A",
                "assigned_room_type": "A",
                "booking_changes": 0,
                "deposit_type": "No Deposit",
                "customer_type": "Transient",
                "adr": 110.0 + (i % 40),
                "reservation_status": "Canceled" if is_canceled else "Check-Out",
                "reservation_status_date": "2016-06-01",
                "name": f"Guest {i}",
                "email": f"guest{i}@example.com",
            }
        )
    # Add one invalid negative ADR row to verify filtering
    rows.append({**rows[0], "adr": -25.0})
    pd.DataFrame(rows).to_csv(path, index=False)


def test_prepare_dataset_strips_pii_and_post_outcome_columns(tmp_path):
    raw_csv = tmp_path / "hotel_bookings.csv"
    out_dir = tmp_path / "processed"
    _make_sample_kaggle_csv(raw_csv, n_rows=160)

    manifest = prepare(raw_csv, out_dir)
    assert manifest["source_rows"] == 161
    assert manifest["clean_rows"] == 160
    assert manifest["rejected_rows"] == 1
    assert manifest["training_only"] is True

    clean = pd.read_csv(out_dir / "hotel_booking_demand_clean.csv")
    assert set(FEATURES).issubset(clean.columns)
    for forbidden in ("name", "email", "reservation_status", "reservation_status_date", "assigned_room_type"):
        assert forbidden not in clean.columns

    daily = pd.read_csv(out_dir / "hotel_booking_daily_demand.csv")
    assert {"hotel", "arrival_date", "arrival_booking_count"}.issubset(daily.columns)
    assert (out_dir / "dataset_manifest.json").is_file()


def test_train_historical_trains_cancellation_and_daily_demand(tmp_path):
    raw_csv = tmp_path / "hotel_bookings.csv"
    out_dir = tmp_path / "processed"
    art_dir = tmp_path / "artifacts"
    _make_sample_kaggle_csv(raw_csv, n_rows=240)
    prepare(raw_csv, out_dir)

    clean = pd.read_csv(out_dir / "hotel_booking_demand_clean.csv", parse_dates=["arrival_date", "booking_created_date_estimate"])
    cancel_metrics = train_cancellation(clean, art_dir)
    assert (art_dir / "historical_cancellation_model.joblib").is_file()
    assert 0.0 <= cancel_metrics["test_roc_auc"] <= 1.0
    assert cancel_metrics["train_rows"] + cancel_metrics["validation_rows"] + cancel_metrics["test_rows"] == 240

    demand_metrics = train_daily_demand(out_dir / "hotel_booking_daily_demand.csv", art_dir)
    assert (art_dir / "historical_demand_models.joblib").is_file()
    assert any(v.get("status") == "trained" for v in demand_metrics.values())


def test_importer_refuses_operational_db_and_defaults_to_dry_run(tmp_path):
    csv_path = tmp_path / "sample.csv"
    pd.DataFrame([{"hotel": "City Hotel", "adr": 100}]).to_csv(csv_path, index=False)

    importer = Path(__file__).resolve().parents[1] / "data_pipeline" / "import_to_ml_mongodb.py"

    refused = subprocess.run(
        [sys.executable, str(importer), "--input", str(csv_path), "--database", "smartstayx"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert refused.returncode != 0
    assert "Refusing" in refused.stderr or "Refusing" in refused.stdout

    dry = subprocess.run(
        [sys.executable, str(importer), "--input", str(csv_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert dry.returncode == 0
    assert "DRY RUN" in dry.stdout
