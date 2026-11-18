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
        string idempotencyKey
    }
```

---

## 2. Key Indexes & Performance Optimization

| Collection | Indexed Fields | Type | Query Pattern Optimized |
|---|---|---|---|
| `bookings` | `{ room: 1, checkInDate: 1, checkOutDate: 1, status: 1 }` | Compound | Fast overlap availability validation |
| `bookings` | `{ user: 1, createdAt: -1 }` | Compound | User booking portal & history sorting |
| `bookings` | `{ hotel: 1, createdAt: -1 }` | Compound | Owner PMS dashboard aggregations |
| `bookings` | `{ idempotencyKey: 1 }` | Unique Sparse | Concurrency duplicate submission blocker |
| `rooms` | `{ hotel: 1, isAvailable: 1 }` | Compound | Hotel room listings & inventory management |
| `hotels` | `{ city: 1 }` | Text/Standard | Destination search queries |
| `webhooklogs` | `{ eventId: 1 }` | Unique | Stripe webhook idempotency audit |
