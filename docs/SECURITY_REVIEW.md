# SmartStayX — Security Review & Data Integrity Architecture

**Document Version:** 2.0.0  
**Compliance Standards:** OWASP Top 10, WCAG 2.2 AA, PCI-DSS Level 1 (Stripe Delegated)

---

## 1. Authentication & Role-Based Access Control (RBAC)

- **Identity Provider:** Clerk JWT authentication with asymmetric RSA cryptographic signature verification.
- **Backend Guard:** `protect` middleware (`backend/middleware/authMiddleware.js`):
  - Extracts Bearer token or Clerk session claims.
  - Automatically verifies user against MongoDB `User` collection.
  - Binds sanitized `req.user` and `req.auth` context.
- **Owner Role Verification:** `requireOwner` middleware (`backend/middleware/requireOwner.js`):
  - Confirms user role is `hotelOwner` or verifies ownership of registered properties in `Hotel` collection.
  - Prevents non-owners or malicious actors from modifying room inventory, rates, staff, or access logs.

---

## 2. Booking Concurrency & Double-Booking Prevention

### Overlap Invariant
To guarantee mathematical exclusivity across reservations blocking room inventory:
$$\text{requestedCheckIn} < \text{existingCheckOut} \quad \text{AND} \quad \text{requestedCheckOut} > \text{existingCheckIn}$$
Exclusion: Statuses `cancelled` and `expired` release inventory immediately.

### Redis Distributed Locking
- Mutex Key: `lock:booking:room:${roomId}`
- Lock acquired with 15-second TTL during checkout session generation.
- Concurrency test guarantee: If two guests simultaneously attempt to checkout the same room for overlapping dates, one succeeds in acquiring the atomic key while the other receives an immediate HTTP 409 conflict.

### Idempotency Key Guard
- Every booking request accepts an `idempotencyKey`. Duplicate submissions (e.g. repeated button clicks or network retries) return the existing transaction without double-charging or creating duplicate documents.

---

## 3. Stripe Payment Security & Webhook Signature Verification

- **Card Data Exposure:** 0% on SmartStayX servers. All sensitive card and billing inputs are handled via Stripe-hosted checkout or Stripe Elements iframe.
- **Webhook HMAC Verification:**
  - Route: `/api/bookings/stripe-webhook` mounted with `express.raw({ type: 'application/json' })`.
  - Signature verified using `stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET)`.
  - Client-side payment reports are **never trusted** by backend financial ledgers.
- **Webhook Idempotency:**
  - Every Stripe event ID is logged in the `WebhookLog` collection with a unique index. Duplicate webhook retries are recognized and acknowledged without duplicate ledger updates.

---

## 4. Injection, Sanitization & Input Validation

- **NoSQL Injection:** Sanitized using `express-mongo-sanitize` on all incoming query, body, and parameter objects.
- **Object ID Validation:** All request identifiers checked via `mongoose.Types.ObjectId.isValid(id)`.
- **Server-Side Validation:** Zod schemas in `backend/validators/bookingValidators.js` and `roomValidators.js` enforce strict typing on check-in/out dates, guest counts, and price parameters.
- **Helmet Headers:** HTTP headers configured with `helmet()` covering CSP, HSTS, X-Frame-Options, and X-Content-Type-Options.
- **Rate Limiting:** Express rate limiting active on `/api/*` endpoints (200 requests/minute).
