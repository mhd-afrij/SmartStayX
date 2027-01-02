# SmartStayX real-data migration safety and cutover checklist

## Current separation

- Operational database: `SmartStayX`
- Historical ML database: `SmartStayX_ML`
- Historical dataset must never be inserted into `Booking`, `Hotel`, `Room`,
  `User`, `Payment`, or `Review` operational collections.

## Required gates before any live-data cleanup

1. Confirm current production/staging MongoDB target and account ownership.
2. Take and verify a restorable full backup.
3. Export read-only counts for every collection.
4. Identify demo records from positive evidence (seed provenance, known seed IDs,
   controlled seed timestamps, placeholder-domain accounts, and dependency graph).
5. Mark uncertain records as KEEP; never infer that a record is demo solely from
   its age, low activity, or missing optional fields.
6. Produce a deletion allowlist and dependency report for explicit review.
7. Verify that replacement real hotel catalogue records, room inventory, owner
   relationships, images, locations, and booking availability are ready.
8. Obtain a separate explicit approval for the exact deletion allowlist.
9. Execute deletion in a maintenance window with a tested rollback plan.
10. Verify indexes, references, authentication, owner dashboard, booking, payment,
    review, and public search flows.

## Why Kaggle cannot replace the operational catalogue

Hotel Booking Demand contains anonymized historical reservation records for City
Hotel and Resort Hotel. It does not supply the real hotel names, addresses, room
numbers, room inventory, owners, guest accounts, payments, or review relationships
needed by SmartStayX's operational schemas.

## Model interpretation

- Cancellation: binary `is_canceled`; use only features known at booking time.
- Demand: daily arrival booking count, not room occupancy.
- Pricing: ADR prediction is exploratory; ADR is not an optimal-price label and
  does not establish price elasticity or conversion uplift.
- Recommendations: retain the current application recommendation engine until
  SmartStayX has sufficient valid user-item interactions.

## Rollback

Keep a verified pre-migration backup and the prior production ML artifacts. Do not
delete old model files until new model compatibility, metrics, latency, and API
contract checks pass in a staging environment.
