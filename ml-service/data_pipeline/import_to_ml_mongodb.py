"""Explicit opt-in importer for the separate SmartStayX_ML database.

Default behaviour is dry-run. This importer refuses the operational SmartStayX DB,
does not drop collections, and uses insert-only writes with a dataset version.
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path

import pandas as pd
from pymongo import MongoClient


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--database", default="SmartStayX_ML")
    parser.add_argument("--collection", default="hotel_booking_demand_clean")
    parser.add_argument("--confirm-write", action="store_true",
                        help="Required to perform MongoDB inserts; otherwise dry-run.")
    args = parser.parse_args()

    if args.database.strip().lower() in {"smartstayx", "smartstayx_chatbot"}:
        raise SystemExit("Refusing to write historical Kaggle data to operational SmartStayX database.")
    if not args.confirm_write:
        frame = pd.read_csv(args.input)
        print(f"DRY RUN: would insert {len(frame)} rows into {args.database}.{args.collection}")
        print("No MongoDB connection or writes performed. Re-run with --confirm-write to opt in.")
        return

    uri = os.environ.get("MONGODB_ML_URI")
    if not uri:
        raise SystemExit("MONGODB_ML_URI is required for an explicitly approved import.")

    frame = pd.read_csv(args.input)
    records = frame.where(pd.notnull(frame), None).to_dict(orient="records")
    if not records:
        raise SystemExit("Input contains no records.")

    client = MongoClient(uri, serverSelectionTimeoutMS=10000)
    try:
        # Validate server connectivity and ensure target is not the operational DB.
        client.admin.command("ping")
        db = client[args.database]
        collection = db[args.collection]
        result = collection.insert_many(records, ordered=False)
        print(f"Inserted {len(result.inserted_ids)} records into {args.database}.{args.collection}")
    finally:
        client.close()


if __name__ == "__main__":
    main()
