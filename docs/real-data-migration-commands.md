# Real-data migration commands (implementation package)

Run from the repository root unless noted.

```powershell
cd ml-service
python -m pip install -r requirements.txt
python -m pip install -r data_pipeline/requirements-extra.txt
python data_pipeline/prepare_dataset.py --input "D:\datasets\hotel_bookings.csv" --output-dir "data\processed"
python training/train_historical.py --clean-csv "data\processed\hotel_booking_demand_clean.csv" --daily-csv "data\processed\hotel_booking_daily_demand.csv" --output-dir "artifacts\historical"
```

Inspect:
- `data\processed\dataset_manifest.json`
- `artifacts\historical\historical_metrics.json`

MongoDB import is not part of the default training path. It requires a separate
approved `MONGODB_ML_URI` and explicit `--confirm-write` flag. Never use the
operational `MONGODB_URI` for this importer.
