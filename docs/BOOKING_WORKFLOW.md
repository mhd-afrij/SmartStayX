# SmartStayX — Complete Online Booking Engine Workflow

**Document Version:** 2.0.0  
**Scope:** 9-Step End-to-End Guest Booking Lifecycle, Dynamic Calculation, Concurrency & Settlement

---

## 1. Booking Engine Lifecycle Overview

```mermaid
flowchart TD
    A["Step 1: Dates & Occupancy Selection"] --> B["Step 2: Room Availability Verification (/api/bookings/check-availability)"]
    B -->|Occupied| A
    B -->|Available| C["Step 3: Rate Plan Selection (Flexible vs Advance 10% Off)"]
    C --> D["Step 4: Concierge Add-on Customization"]
    D --> E["Step 5: Guest Information & Preferences"]
    E --> F["Step 6: Dynamic Pricing Breakdown & Itemized Folio"]
    F --> G["Step 7: Room Hold & Idempotency Key (/api/bookings/book)"]
    G --> H{"Payment Choice"}
    H -->|Stripe Checkout| I["Step 8A: Stripe Hosted Session (/api/bookings/create-checkout-session)"]
    H -->|Pay At Hotel| J["Step 8B: Direct Confirmed Reservation"]
    I --> K["Step 9: Stripe Webhook Confirms Transaction"]
    J --> L["Step 9: Digital Voucher & Confirmation Folio"]
    K --> L
```

---

## 2. Detailed Phase Specifications

### Step 1: Search & Occupancy Selection
- Check-in and check-out dates are verified using `checkOut > checkIn`.
- Default occupancy logic and guest quantity validation (1-6 guests).

### Step 2: Atomic Availability Validation
- Overlap invariant:
  $$\text{requestedCheckIn} < \text{existingCheckOut} \quad \text{AND} \quad \text{requestedCheckOut} > \text{existingCheckIn}$$
- Excludes cancelled (`BOOKING_STATUS.CANCELLED`) and expired (`BOOKING_STATUS.EXPIRED`) records.
- Redis lock key: `lock:booking:room:${room}` prevents double-booking during concurrent user checkouts.

### Step 3: Rate Plan Selection
- **Best Flexible Rate:** 100% refundable up to 48 hours prior to arrival. Standard nightly dynamic pricing.
- **Advance Purchase Rate:** 10% instant discount applied to base nightly rate in exchange for non-refundable commitment.

### Step 4: Concierge Add-on Customization
- Executive Airport Chauffeur (Flat \$85)
- Artisan Gourmet Breakfast (\$35 per guest per night)
- Thermal Spa & Hydrotherapy Pass (Flat \$50)

### Step 5: Primary Guest Information & Special Demands
- Full Name, Contact Email, Contact Phone.
- Special accommodations: Dietary restrictions, floor preferences, late arrival notes.

### Step 6: Dynamic Pricing Transparency Folio
- Base Room Rate per night.
- Dynamic adjustments (Weekend surcharge +15%, High Demand +20%, Seasonal multipliers).
- Length-of-stay discounts (7+ nights = 10% off; 14+ nights = 15% off; 30+ nights = 20% off).
- Early-bird discounts (>30 days = 10% off).
- Repeat guest loyalty discounts (5% off).
- Taxes & municipal tourism fees (12%).
- Complete guaranteed grand total.

### Step 7: Booking Creation & Temporary Inventory Hold
- MongoDB document initialized with status `pending`.
- `holdExpiresAt` window configured (15-30 minutes).
- `idempotencyKey` prevents duplicate transaction submissions.

### Step 8 & 9: Settlement & Confirmation Pass
- **Stripe Checkout:** Redirects guest to Stripe secure checkout. Upon successful card verification, webhook receives signed payload, verifies HMAC signature with `STRIPE_WEBHOOK_SECRET`, updates status to `confirmed`, and records event in `WebhookLog`.
- **Pay At Hotel:** Direct confirmation holding room with settlement upon check-in.
- **Folio Artifact:** Digital voucher with unique reference code, printable receipt, and synchronisation with guest's `/my-bookings` portal.
