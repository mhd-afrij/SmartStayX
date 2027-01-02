# SmartStayX historical hotel dataset pipeline

## Scope and safety

This pipeline uses the Kaggle **Hotel Booking Demand** dataset as anonymized historical
training data. It does not represent SmartStayX customers, current hotels, current room
inventory, payments, or live bookings.

- Keep the CSV outside Git; do not commit downloaded datasets.
- Do not put guest PII, credentials, or MongoDB URIs in source control.
- `prepare_dataset.py` is local-file only and never connects to MongoDB.
- `import_to_ml_mongodb.py` defaults to dry-run, refuses database `SmartStayX`,
  never drops collections, and requires both `MONGODB_ML_URI` and `--confirm-write`.
- Imported records belong in `SmartStayX_ML`, never operational collections.
- Daily demand means count of arrivals, not occupancy. The source lacks historical
  inventory snapshots, so occupancy cannot be reliably reconstructed.
- The historical cancellation model uses booking-time features only. It excludes
  `reservation_status`, `reservation_status_date`, and other post-outcome fields.
- The inferred booking creation date (`arrival_date - lead_time`) is an estimate.

## Dataset

Kaggle: https://www.kaggle.com/datasets/jessemostipak/hotel-booking-demand

Download the CSV manually from Kaggle and place it somewhere outside the repository,
for example `D:/datasets/hotel_bookings.csv`.

## Install optional pipeline dependencies

From `ml-service`:

```bash
python -m pip install -r requirements.txt
python -m pip install -r data_pipeline/requirements-extra.txt
```

## Prepare and validate

```bash
python data_pipeline/prepare_dataset.py \
  --input "D:/datasets/hotel_bookings.csv" \
  --output-dir "data/processed"
```

Review `dataset_manifest.json`, rejected row count, date range, cancellation rate,
and output CSV samples before proceeding.

## Train experimental models

```bash
python training/train_historical.py \
  --clean-csv data/processed/hotel_booking_demand_clean.csv \
  --daily-csv data/processed/hotel_booking_daily_demand.csv \
  --output-dir artifacts/historical
```

The script writes separate `historical_*` artifacts. It does not overwrite the
existing production model files and does not change API behaviour.

## Optional separate-database import

First configure `MONGODB_ML_URI` in the shell/secret manager. The URI must target an
authorized MongoDB account with access only to the dedicated ML database.

Dry-run (no connection or writes):

```bash
python data_pipeline/import_to_ml_mongodb.py \
  --input data/processed/hotel_booking_demand_clean.csv
```

Actual insert is a separate, explicit operation:

```bash
python data_pipeline/import_to_ml_mongodb.py \
  --input data/processed/hotel_booking_demand_clean.csv \
  --database SmartStayX_ML \
  --collection hotel_booking_demand_clean \
  --confirm-write
```

The importer is insert-only. It does not drop or replace data. For reruns, use a
new dataset-version collection or implement a reviewed idempotent import strategy.

## Not included in this first implementation package

- No live SmartStayX MongoDB migration or demo-data deletion.
- No replacement of existing Flask predictor artifacts or endpoint contracts.
- No claims of occupancy or revenue ground truth.
- No creation of hotel catalogue, rooms, owners, guest accounts, or payments.
- No automatic Kaggle download (Kaggle credentials are user-controlled).
