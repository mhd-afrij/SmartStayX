# SmartStayX — MongoDB Database Architecture & Schema Specifications

**ODM:** Mongoose v9  
**Engine:** MongoDB 6.0+  
**Design Pattern:** Normalized relational model with selective denormalization for high-throughput reads

---

## 1. Entity-Relationship Model

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    USER ||--o{ HOTEL : owns
    USER ||--o{ SERVICE_REQUEST : submits
    USER ||--o{ REVIEW : writes
    HOTEL ||--|{ ROOM : contains
    HOTEL ||--o{ STAFF : employs
    ROOM ||--o{ BOOKING : reserved_in
    ROOM ||--o{ OFFER : has
    BOOKING ||--o{ SERVICE_REQUEST : generates
    STAFF ||--o{ SERVICE_REQUEST : assigned_to

    USER {
        string _id PK "Clerk User ID"
        string name
        string email
        string role "user | hotelOwner"
        object profile
    }

    HOTEL {
        ObjectId _id PK
        string name
        string city
        string address
        string owner FK "User ID"
        object pricingRules
    }

    ROOM {
        ObjectId _id PK
        ObjectId hotel FK
        string roomType
        number pricePerNight
        array amenities
        array images
        boolean isAvailable
        string roomNumber
        string bedType
        number maxGuests
        number sizeSqFt
        number floor
        string housekeepingStatus
        string maintenanceStatus
    }

    BOOKING {
        ObjectId _id PK
        string user FK
        ObjectId room FK
        ObjectId hotel FK
        date checkInDate
        date checkOutDate
        number nights
        number totalPrice
        string status "pending | confirmed | checked_in | checked_out | cancelled"
        string paymentMethod
        boolean isPaid
        string paymentState
        string paymentStatus "read-only virtual, not stored"
        string idempotencyKey
        string ratePlan
        array addOns
        string guestPhone
        string specialRequests
        string assignedRoomNumber
        object cancellationPolicySnapshot
        object pricingBreakdown
    }
```

---

## 2. Key Indexes & Performance Optimization

| Collection | Indexed Fields | Type | Query Pattern Optimized |
|---|---|---|---|
| `bookings` | `{ hotel: 1, checkInDate: 1, checkOutDate: 1, status: 1 }` | Compound | Owner occupancy and hotel date-range reads |
| `bookings` | `{ user: 1, createdAt: -1 }` | Compound | Guest booking portal & history sorting |
| `bookings` | `{ idempotencyKey: 1 }` | Standard (not unique) | Duplicate-submission lookup; atomicity comes from the Redis lock + transaction |
| `rooms` | `{ hotel: 1, roomNumber: 1 }` | Partial (non-empty numbers) | Room-number lookup within a hotel |
| `rooms` | `{ hotel: 1, maintenanceStatus: 1, housekeepingStatus: 1 }` | Compound | Operational dashboard filtering |
| `hotels` | `{ owner: 1 }`, `{ city: 1 }` | Standard | Owner hotels and destination search |
| `webhooklogs` | `{ eventId: 1 }` | Unique | Stripe webhook idempotency audit |

Room overlap safety is enforced by the Redis room lock plus a transaction in `bookingService.createBooking`, not by an index.

---

## 3. Phase 5 additive refinement (2026-11-22)

All new fields are optional/defaulted; no collection, field or production record is removed. `paymentState` remains the authoritative Stripe state; `paymentStatus` is a read-only virtual so there is no second source of truth. Booking snapshots (`guestPhone`, `specialRequests`, `assignedRoomNumber`, `pricingBreakdown`, `cancellationPolicySnapshot`) copy live data at booking time — `User.profile` and `Room` remain authoritative for current values. `addOns.amount` is informational and is not added to `totalPrice` yet.

- `Hotel.operationalSettings.checkInTime/checkOutTime/timezone` and cancellation policy are **stored but not enforced** by the booking engine; global `bookingConfig` still drives pricing and holds.
- `Room.housekeepingStatus`/`maintenanceStatus` are informational; `isAvailable` still controls guest booking.

### Rollout / rollback

1. **Expand:** deploy the schemas (optional fields, defaults, indexes) with the unchanged writers. Existing documents validate because every new field has a default or is unset.
2. **Backfill:** `npm run db:backfill:domain -- --apply` sets only missing fields, in batches, and is idempotent. Run `npm run db:backfill:domain` first for a dry-run count. It reports bookings with dangling `room`/`hotel` references instead of guessing values.
3. **Verify:** `npm test` (schema/validation tests in `backend/test/domainModel.test.js`) and spot-check a sample of hydrated rooms, hotels and bookings.
4. **Rollback:** the new fields are not read by any critical path; reverting the schema code leaves the stored extra data harmless. No data is deleted.

Mongoose `autoIndex` creates the declared indexes in development; create them explicitly in production before enabling the new dashboard filters.
