# SmartStayX — Project Audit & Repository Inspection

**Date:** November 2026  
**Auditor:** Principal Product Designer & Full-Stack Architect  
**Repository State:** Existing Production Full-Stack Application  
**Primary Tech Stack:** React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, Node.js, Express, MongoDB (Mongoose), Redis (ioredis), Clerk Auth, Stripe

---

## 1. Executive Summary

SmartStayX is an enterprise-grade luxury hotel booking and property management platform designed for two primary user groups:
1. **Guests:** Discover hotels, explore rooms with dynamic pricing, plan trips using AI-powered destination itineraries, book rooms through a Stripe checkout or Pay-at-Hotel workflow, and manage their reservations and profile.
2. **Hotel Owners & Operators:** Multi-property management dashboard with revenue analytics, occupancy tracking, room inventory CRUD, housekeeping and staff dispatch, dynamic pricing rule configuration, offer creation, and financial audit trails.

The project is architected with a decoupled Client-Server architecture:
- `frontend/`: React 19 single-page application powered by Vite, Tailwind CSS v4, and React Router v7.
- `backend/`: Express 5 REST API using Mongoose for MongoDB, Redis for booking concurrency locks, Clerk for user identity and role verification, and Stripe for payments.

---

## 2. Directory & Architecture Mapping

```
SmartStayX/
├── backend/
│   ├── config/             # DB (Mongoose), Cloudinary, runtime defaults, booking pricing defaults
│   ├── constants/           # Booking statuses, standard error/success messages, HTTP codes
│   ├── controllers/         # Express route handlers (booking, hotel, room, chat, places, etc.)
│   ├── middleware/          # Clerk auth, role verification (requireOwner), upload, validation, errorHandler
│   ├── models/              # Mongoose schemas: Hotel, Room, Booking, User, Staff, ServiceRequest,
│   │                        # Offer, Review, Testimonial, ChatLog, Notification, SupportConversation,
│   │                        # TripItinerary, Destination, WebhookLog
│   ├── routes/              # Express routers mounted under /api/*
│   ├── services/            # Core business logic: bookingService.js (pricing engine, availability,
│   │                        # distributed locks), roomService.js (query filters, cache warming)
│   ├── utils/               # Stripe client, Redis client, booking cleaner cron, notification helper, logger
│   ├── validators/          # Zod request payload schemas
│   └── server.js            # Express application entry point
├── frontend/
│   ├── src/
│   │   ├── assets/          # Static assets, SVG icons, destination data
│   │   ├── components/      # Shared UI: Navbar, Footer, Hero, HotelCard, BookingModal, ChatBot,
│   │   │                    # ErrorBoundary, StarRating, TripPlanner, dashboard components
│   │   ├── config/          # Central ConfigManager, API endpoints map
│   │   ├── constants/       # Booking statuses, pricing rules, messages
│   │   ├── context/         # AppContext: currency conversions, multi-language i18n, Clerk auth, user state
│   │   ├── owner/      # Owner dashboard pages: Dashboard, HotelManagement, AddRoom, ListRoom,
│   │   │                    # ManageOffers, PaymentManagement, StaffManagement, ServiceManagement,
│   │   │                    # ReviewsManagement, TestimonialsManagement, DestinationManagement
│   │   ├── pages/           # Public pages: Home, AllRooms, RoomDetails, MyBookings, TripPlanner,
│   │   │                    # Experience, About, Blog
│   │   ├── services/        # ApiService (with automatic retry), BookingService
│   │   ├── styles/          # navbar.css, custom styles
│   │   └── test/            # Vitest unit & integration test suites
│   ├── package.json         # React 19, Tailwind CSS v4, Framer Motion v12, Vitest v4
│   └── vite.config.js       # Vite configuration with proxy to http://127.0.0.1:3000
└── docs/                    # Complete architectural and system documentation
```

---

## 3. Database Schema & Data Relationships

### Mongoose Models
| Model | Primary Keys / Indexes | Relations | Purpose |
|-------|------------------------|-----------|---------|
| **User** | `_id` (Clerk ID string) | Has many Bookings, Hotels | Stores profile, search history, preferences, and role (`user` or `hotelOwner`). |
| **Hotel** | `_id` (ObjectId), `owner` (ref User) | 1:N with Rooms, Bookings, Staff | Stores hotel metadata, city, amenities, images, and custom `pricingRules`. |
| **Room** | `_id` (ObjectId), `hotel` (ref Hotel) | N:1 with Hotel, 1:N with Bookings | Room type, nightly base price, amenities array, images, and availability toggle. |
| **Booking** | `_id` (ObjectId), `idempotencyKey` | N:1 with User, Room, Hotel, Offer | Core booking ledger: checkInDate, checkOutDate, nights, base & dynamic price, status enum, payment details. |
| **Offer** | `_id` (ObjectId), `room` (ref Room) | N:1 with Room | Special promotional discount codes and percentage deductions with validity window. |
| **Staff** | `_id` (ObjectId), `hotel` (ref Hotel) | N:1 with Hotel, 1:N with ServiceRequests | Hotel operational staff categorized by Housekeeping, Maintenance, Room Service, Front Desk. |
| **ServiceRequest** | `_id`, `guest`, `hotel`, `room` | N:1 with User, Hotel, Room, Staff | Housekeeping / maintenance guest service tickets with lifecycle states. |
| **ChatLog** | `_id`, `user` (ref User) | N:1 with User | Conversation log capturing user intent, context, and responses. |
| **Review** / **Testimonial** | `_id`, `room`, `user` | N:1 with Room, User | Guest ratings, feedback, verified stay confirmation, and owner moderation. |
| **Destination** | `_id`, `name`, `city` | Standalone | Curated destination content with coordinates, tags, and attractions. |
| **WebhookLog** | `_id`, `eventId` (unique) | Standalone | Stripe idempotency audit ledger preventing duplicate payment credit processing. |

---

## 4. Booking Concurrency & Overlap Formula Audit

The booking engine enforces the strict interval overlap invariant:
```javascript
const query = {
  room,
  checkInDate: { $lt: window.checkOut },
  checkOutDate: { $gt: window.checkIn },
  status: { $nin: ['cancelled', 'expired'] },
};
```
Furthermore, the booking engine utilizes **Redis distributed locking**:
- Distributed lock key: `lock:booking:room:${room}`
- Atomic TTL lock prevents double-booking race conditions during checkout initiation.
- Temporary hold mechanism (`holdExpiresAt`) frees uncompleted bookings after the hold window expires via background cleaner (`bookingCleaner.js`).

---

## 5. Dynamic Pricing Engine Audit

The pricing engine in `backend/services/bookingService.js` calculates nightly rates with composite rules:
1. **Weekend Surcharge:** Fri/Sat check-in applies custom or default multiplier (+15%).
2. **High-Occupancy Surge:** When occupied / total rooms exceeds threshold (e.g. 80%), applies surge surcharge (+20%).
3. **Seasonal Multipliers:** Peak dates (summer, holiday seasons) apply rule-based multipliers (e.g. 1.25x).
4. **Last-Minute Discounts:** Bookings made within 48 hours of check-in receive last-minute incentive discounts.
5. **Length-of-Stay Discounts:** Multi-night stays (e.g. 7+ nights, 14+ nights) trigger tiered percentage savings.
6. **Early-Bird Discounts:** Bookings placed >30 days in advance receive discount benefits.
7. **Repeat Guest Loyalty:** Returning guests with confirmed booking history receive loyalty rewards.
8. **Offer Codes:** Promotional codes deduct an additional percentage off the dynamic rate.

---

## 6. Authentication & Permissions Matrix

| Endpoint Group | Role Required | Enforcement Mechanism |
|----------------|---------------|-----------------------|
| `/api/rooms` (GET) | Public | Unauthenticated read |
| `/api/hotels/:id` (GET) | Public | Unauthenticated read |
| `/api/bookings/check-availability` | Public | Unauthenticated check |
| `/api/bookings/calculate-price` | Public / Guest | Optional Clerk token for repeat-guest discount |
| `/api/bookings/book` | Authenticated (`user` or `hotelOwner`) | `protect` middleware extracts Clerk session |
| `/api/bookings/user` | Authenticated Guest | `protect` middleware ensures user matches session ID |
| `/api/hotels/owner` | `hotelOwner` | `protect` + `requireOwner` (validates owner ownership) |
| `/api/bookings/owner/*` | `hotelOwner` | Validates booking's hotel belongs to authenticated owner |
| `/api/services/staff/*` | `hotelOwner` | Validates hotel ownership before staff assignment |

---

## 7. Current Test Coverage & Verification

Vitest test suite:
- Total tests: 81
- Files: 9 suites covering `BookingService`, `StarRating`, `ErrorBoundary`, `Title`, `RoomDetails`, `ConfigManager`, `pricingConfig`, `constants`, `helpers`.
- Verification command: `npm test` inside `frontend/` passes 100% (81/81 passing).

---

## 8. Phase 0 Fresh Verification (2026-11-22)

**Method.** Four independent read-only inspections of the whole repository, cross-checked with direct source reads, a non-mutating Mongoose validation check, and GitHub Actions run logs. Provenance: `HEAD 99b30fa1b83e82854520b6cedd6ecc4a25c396e6` (2026-11-18) with a dirty working tree containing many uncommitted `frontend/src/**` edits and untracked `mockups/`, `HotelIntroduction.jsx`, `StayDetails.jsx`, `FlexCarousel.*`, `blogData.js`. Findings describe that working tree. No application code was modified during this phase.

**Rule applied.** Nothing in §§1–7 was assumed accurate. Each factual claim was re-checked; the results are below.

### 8.1 Verification of claims in §§1–7

| Claim | Verdict | Evidence |
|-------|---------|----------|
| Stack: React 19 / Vite / Tailwind 4 / Framer / Recharts / Express 5 / Mongoose / Redis / Clerk / Stripe (`:6,17-18`) | **VERIFIED** | `frontend/package.json:15-48`, `backend/package.json:15-35`. |
| Guest/owner feature summary, incl. "real-time" operations (`:12-14`) | **PARTIAL** | No WebSocket/SSE/`EventSource` in either codebase; notifications are polled via `GET /api/notifications` (`frontend/src/components/dashboard/Navbar.jsx:62`). |
| Directory map (`:24-59`) | **PARTIAL** | Directories exist. `requireOwner` middleware does not exist (`backend/middleware/` has only 4 files); `ApiService` with retry does not exist (`frontend/src/services/` has `BookingService.js`, `TranslationService.js`, `CurrencyManager.js`). |
| Model table (`:66-78`) | **MOSTLY VERIFIED / INCOMPLETE** | All 11 listed models exist. Omits `Notification.js`, `TripItinerary.js`, `SupportConversation.js`. `Booking.idempotencyKey` is indexed but not unique (`backend/models/Booking.js:25`). |
| Overlap invariant (`:84-92`) | **VERIFIED** | `backend/services/bookingService.js:40-45` and `:283-288` both use `checkInDate $lt`, `checkOutDate $gt`, `status $nin [cancelled, expired]`. |
| Redis lock key `lock:booking:room:${room}` with atomic TTL (`:93-95`) | **FALSE** | Actual key is `booking:lock:${roomId}` (`backend/utils/redisClient.js:77-80`); atomic `SET … PX … NX` is real (`:96`). Docs use the wrong key in three files. |
| `holdExpiresAt` + cleaner free uncompleted bookings (`:96`) | **PARTIAL** | Field and cleaner are real (`Booking.js:24`, `bookingCleaner.js:16-23`); expired status is excluded from availability. Cleaner does not release the Redis lock or notify anyone, and confirmation never re-checks the hold. |
| Pricing rules 1–8 (`:102-110`) | **PARTIAL** | All 8 categories exist (`bookingService.js:158-237`), but documented values are wrong: high-occupancy surcharge is +10%, not +20% (`bookingConfig.js:20-24`); LOS tiers are 7/14/21 nights at 10/20/30% (`:93-97`), not 15%/20% at 14/30. Weekend detection uses local `getDay()` (`:160`) while other date logic is UTC. |
| Permissions matrix (`:116-126`) | **PARTIAL** | Mostly correct public/auth split, but `/api/hotels/owner` has `protect` only (`hotelRoutes.js:13`); "requireOwner" and controller-level ownership checks are ad hoc, not middleware. |
| Test coverage "81 / 9 suites / 100%" (`:132-135`) | **FALSE / OUTDATED** | Actual: 84 client tests in 10 files + 10 server tests in 2 files = 94 tests. CI run `44296920591` reports `Test Files 10 passed`, `Tests 84 passed`, `# tests 10`. |
| Document completeness | **INCOMPLETE** | Original file ended abruptly at §7, line 135. This §8 is the first new content. |

### 8.2 Critical findings

| ID | Finding | Evidence | Impact |
|----|---------|----------|--------|
| **C1** | Four route files import `../middleware/uploadMiddleware.js`, but the tracked file is `uploadMIddleware.js` (capital `I`). | `hotelRoutes.js:4`, `roomRoutes.js:4`, `offerRoutes.js:4`, `destinationRoutes.js:4`; `git ls-files backend/middleware`. | Windows dev resolves the name case-insensitively; Linux/Vercel throws `MODULE_NOT_FOUND` at startup. CI's `node --check` cannot detect unresolved imports. |
| **C2** | `GET /api/bookings/hotel?hotelId=…` sets the query filter from a caller-supplied hotel ID even when `selectedHotel` is not among the caller's hotels. | `bookingController.js:623-629`, reuse in Booking/Room queries at `:726-748`. | Any authenticated user can enumerate another owner's bookings and populated guest records. Cross-tenant PII disclosure. |
| **C3** | `Booking.priceMultiplier` has `min: 1`, but the pricing engine produces values as low as 0.85–0.95 for every discount. | `backend/models/Booking.js:14`; `bookingService.js:191-219,316`. Runtime check: `new Booking({..., priceMultiplier: 0.9}).validateSync()` → `Path priceMultiplier (0.9) is less than minimum allowed value (1)`; `1.1` passes. | Every discounted booking creation/modification fails validation. Confirmed by execution, not inferred. |
| **C4** | `modifyBooking` passes `booking.room._id` (ObjectId) into `checkAvailability`, whose first guard rejects non-strings. | `bookingController.js:232,255-263`; `bookingService.js:38`. | The whole reservation-modification workflow is unreachable; the controller always returns `ROOM_NOT_AVAILABLE`. |
| **C5** | Expired holds can still be paid and confirmed. `confirmPayment` sets `isPaid`/`CONFIRMED` with no status or `holdExpiresAt` re-check. | `bookingService.js:346-356`; only `createCheckoutSession` checks the hold (`bookingController.js:354-356`). | A room released by the cleaner can be resold while the original guest still pays and overwrites it as confirmed. |
| **C6** | Stripe webhook catches and logs a failed `confirmPayment`, then still writes `WebhookLog.create({eventId})`. | `bookingController.js:450-466`. | The event is permanently marked processed while the booking was never confirmed; Stripe retries are deduplicated away. Payment loss. |

### 8.3 High findings

| ID | Finding | Evidence |
|----|---------|----------|
| H1 | Any authenticated user can create/update/delete public destinations — `protect` only, no role or ownership check. | `destinationRoutes.js:16,22,24`, `destinationController.js:5-33,60-100`. |
| H2 | Chat endpoint appends to any support conversation by client-supplied ID without the existing `canAccessConversation` check. | `chatController.js:136-149` vs `supportController.js:8-15`. |
| H3 | `PUT /api/notifications/:notificationId/read` references an undeclared variable and always throws `ReferenceError`. | `notificationController.js:57`, catch at `:65-66`. |
| H4 | `protect` returns HTTP **200** on authentication failure (`res.json` with no status); Clerk is silently disabled when either key is missing; `.env.example` omits the required publishable key. | `middleware/authMiddleware.js:13-15`, `server.js:96-107`, `.env.example:16-18`. Failure still blocks access; the risk is clients treating 200 as success. |
| H5 | Hotel deletion cascades `Booking.deleteMany` including paid bookings, with no refund/notification; leaves dangling references in 7 collections. | `hotelController.js:176-190`. |
| H6 | Controllers return raw `error.message` in production, bypassing the sanitizing error handler. | `hotelController.js:43,64,74,112,128,153,194`; `roomController.js:58,92,104,126,143,200`; `bookingController.js:171,218,579,836`; `middleware/errorHandler.js:8`. |
| H7 | Uploads trust a client-supplied `mimetype`, write to OS temp, and never delete temp files; reachable from the unauthorised destination routes. | `middleware/uploadMIddleware.js:6-13`; callers in 4 controllers. |
| H8 | `backend/vercel.json` declares a serverless build, but `server.js` calls `app.listen()`, opens DB/Redis and starts intervals at module load. | `vercel.json:3-19`; `server.js:149-169`. No build script or `dist/` exists; `includeFile` is a no-op. |
| H9 | Documented idempotency guard does not exist. A fresh key is generated per call, the index is not unique, no endpoint accepts the key. | `bookingService.js:304`, `Booking.js:25`; contradicted by `SECURITY_REVIEW.md:33-34`, `BOOKING_WORKFLOW.md:66`. Duplicate submits create duplicate holds/charges. |
| H10 | Redis is not an optional cache for booking creation: absent Redis returns 409, contradicting the documented in-memory fallback. | `redisClient.js:66-86`, `bookingService.js:275-276` vs `DEPLOYMENT_GUIDE.md:70`. |
| H11 | Owner dashboard calls `/api/maintenance/report`, which is mounted nowhere. | `frontend/src/owner/pages/Dashboard.jsx:115`; no server match (repo-wide grep). |
| H12 | Stripe refund is executed before the DB write; a save failure leaves money refunded with `refundStatus: pending`. | `bookingController.js:208-214`. |
| H13 | Clerk user deletion only deletes the User; hotels, offers, bookings and reviews keyed by that ID remain. | `clerkWebhooks.js:57-59`; refs in `Booking.js:6`, `Hotel.js:9`, `Offer.js:13`, `Review.js:6`. |
| H14 | Test documentation is materially wrong (81/9 → 94/12); claimed retry, idempotency and overlap tests do not exist. | `TEST_REPORT.md:5-9,21,31-34`; `PROJECT_AUDIT.md:132-135`; `README.md:128-133`. |
| H15 | README/API_REFERENCE list many endpoints that do not exist (`/api/bookings/pay`, `/webhook`, `/api/chat/send`, `/api/places/itinerary`, `/api/rooms/hotel/:id`, `/api/services/staff/toggle-availability`). | `README.md:162,166,187,199`; `API_REFERENCE.md:35,91`. |

### 8.4 Medium findings

- **Booking data integrity** — No compound index backs the overlap query on `Booking`; hot filters (`hotel`, `user`, `holdExpiresAt`) are unindexed (`Booking.js:25` only). Room/Hotel/Offer/Staff/ServiceRequest similarly lack indexes for their common filters.
- **Transactions** — `startSession/startTransaction` appears only in `createBooking` (`bookingService.js:278-279`); payment confirmation, cancellation, refunds and status updates are single-document writes with no cross-resource atomicity. Pricing reads inside the transaction are not bound to the session (`:156,167-175,225-231,295`).
- **Lock lifecycle** — Key is per-room, not per-date (`redisClient.js:77-80`); 10s TTL (`bookingConfig.js:60-62`) can lapse mid-transaction; extension happens after commit and its result is ignored (`bookingService.js:332`); no controller explicitly releases it on payment/cancel.
- **Webhook races** — `WebhookLog.findOne` then `create` is check-then-create (`bookingController.js:446-467`); Clerk webhook has no event log at all.
- **Cache** — `roomService.toggleAvailability` invalidates only `rooms:page:*`; trending cache (5 min) and booking-driven staleness remain (`roomService.js:105-114`).
- **Money and time** — Amounts are JS `Number` with `toFixed(2)`/`Math.round`; no `Decimal128` or currency field on Booking (`Booking.js:17`, `bookingService.js:219-241`). Weekend surcharge uses local time while all other date logic is UTC. Zero-price rooms make `totalSavings` NaN (`bookingService.js:241`).
- **Authorization consistency** — Ownership checks mix `req.user._id` and `req.auth().userId` (e.g. `serviceController.js:19-20` vs `roomController.js:9-12`); `ensureOwner` in `testimonialController.js:9-21` checks any-hotel ownership, not per-resource scope, and auto-promotes roles.
- **CORS and redirects** — `cors()` allows every origin (`server.js:42`); Stripe success/cancel URLs fall back to the `Origin` header when `FRONTEND_URL` is unset (`bookingController.js:358-377`).
- **Validation gaps** — ~30 write endpoints rely only on the global sanitizer and Mongoose casting; no `validateRequest`. `Offer.discountPercent` has no bounds (`Offer.js:8`), allowing negative totals.
- **Client config drift** — `frontend/src/config/endpoints.js` contains dead/wrong entries (`/api/auth/*`, `/api/user/searches`, `/api/rooms/owner`, `/api/rooms/hotel/:id`); only `BookingService.js` uses the map. `frontend/src/owner/pages/Dashboard.jsx:115` bypasses it with a nonexistent endpoint.
- **Duplicated constants** — Booking statuses exist in four divergent forms (`backend/constants/bookingStatuses.js:3-23` with 6, `frontend/src/constants/bookingStatuses.js:2-13` with 4, `frontend/src/constants/index.js:36-43` with 5, `ui/StatusBadge.jsx:6-83` with 15) plus the `Booking.js:19-23` enum. Payment status is boolean in one client file and strings in another.
- **Duplicated modules** — `frontend/src/services/CurrencyManager.js` and `AppContext.jsx:9-16` carry different FX symbols; `TranslationService.js` and `AppContext.jsx:28-166` carry separate dictionaries.
- **CI/CD** — No deploy step exists; `backend/vercel.json` is unused by CI. Node 20 action runtime is deprecated; recent runs are annotated "forced to run on Node.js 24" and warn of the Ubuntu 26 migration. `node --check` does not resolve imports (missed C1).
- **Cost/abuse** — Public Google Places proxy endpoints have no dedicated rate limit; webhooks share the 200/min IP limiter and can be throttled on retry.

### 8.5 Low findings, dead code and incomplete workflows

- Dead/unused: `backend/utils/sanitize.js`; six status arrays in `backend/constants/bookingStatuses.js:13-23`; `REFUND_ERRORS` (`constants/messages.js:50-57`); `lodash` (`backend/package.json:25`); unused client packages `@tanstack/react-table`, `react-is`, `happy-dom`; computed-then-discarded `avgRating` (`bookingController.js:803-808` → `:824`); no-op `await booking.save()` (`:385`); unused config getters `defaultCurrency`/`defaultCountry` (`bookingConfig.js:29-36`).
- Two divergent implementations of the overlap check: shared helper normalizes dates and supports `excludeBookingId` (`bookingService.js:35-50`), while `createBooking` re-implements it inline with raw dates (`:283-288`).
- `getHotelPricingRules` is read twice per creation (`bookingService.js:156,298`), so different snapshots can be used in one booking.
- `modifyBooking` never resets `holdExpiresAt` or regenerates the idempotency key (`bookingController.js:286-296`).
- Refund leaves booking `confirmed`, so it still blocks dates (`bookingController.js:209-210`, `bookingService.js:44`).
- Hardcoded DB name ignores the URI (`config/db.js:15`); Stripe currency hardcoded to `usd` (`bookingController.js:367`) despite `Hotel.currency`; external `fetch` calls have no timeout (`chatController.js:28`, `placesController.js:87`).
- No explicit TODO/FIXME/HACK markers were found; no route without a controller and no controller without a route.

### 8.6 UI-to-backend disconnects (verified)

- Trip Planner fetches an AI reply and discards it; no places/itinerary API is called (`frontend/src/pages/TripPlanner.jsx:87-110`, `ItineraryTimeline.jsx:62-83`).
- ChatBot calls the backend before rule matching for signed-in users, contradicting "instant" rules (`ChatBot.jsx:76-100`).
- Owner dashboard's maintenance report endpoint does not exist (`Dashboard.jsx:115`).
- Guest notifications have no endpoint; `/api/notifications` is hotel-scoped and its mark-as-read route is broken (H3).
- `InvoiceBill.jsx` exists (`components/InvoiceBill.jsx:8-452`) with printable pricing breakdown, but no guest-facing page imports it.

### 8.7 Test coverage and regression gaps

Current: 94 tests (84 client in 10 files, 10 server in 2 files). Client suites cover `Title`, `ErrorBoundary`, `RoomDetails`, `StarRating`, endpoint drift, `BookingService`, `ConfigManager`, constants, helpers and pricing config. Server suites cover only `normalizeBookingWindow` and four **source-text** assertions.

Missing regression tests that would have caught findings above:
1. Linux-case-sensitive import of every route module (C1).
2. Cross-owner `GET /api/bookings/hotel?hotelId=` returns empty (C2).
3. Discounted pricing → `Booking` schema validation, and a discounted booking create/modify round-trip (C3).
4. `checkAvailability` with ObjectId vs string room (C4).
5. Payment confirmation after `holdExpiresAt` does not set `CONFIRMED` (C5).
6. Webhook whose `confirmPayment` throws does not write `WebhookLog` and returns non-2xx (C6).
7. `protect` returns 401, not 200 (H4); `PUT /api/notifications/:id/read` flips `isRead` (H3).
8. Foreign `conversationId` cannot mutate a support conversation (H2); non-owner cannot write destinations (H1).
9. Stripe webhook duplicate-event handling and refund ordering (H12).
10. Concurrent `createBooking` for one room yields one booking; Redis failure behavior (H10).
11. Production error responses contain no raw `error.message` (H6).
12. Client `helpers.test.js:3-44` tests inline copies of helpers, not the actual source helpers — a false-confidence regression gap.

### 8.8 Risk classification

| Class | Findings | Meaning |
|-------|----------|---------|
| **Critical** | C1–C6 | Deployment failure, cross-tenant data exposure, or broken/unsafe money movement. Fix before any further feature work on bookings. |
| **High** | H1–H15 | Authorization gaps, broken workflows, financial inconsistency, misleading docs, or invalid deployment model. |
| **Medium** | §8.4 items | Performance, consistency, cost and maintainability risks with existing workarounds or limited blast radius. |
| **Low** | §8.5 items | Dead code, drift and cosmetic defects; safe to batch. |

**Phase 0 conclusion.** The repository is not in the state its documentation describes. Phase 3 (guest portal) depends on C3, C4, H3 and a guest-scoped notification API; those must be resolved before the guest experience can meet its stated rules. See `docs/IMPLEMENTATION_ROADMAP.md` for the ordered plan and `docs/DEPENDENCY_MAP.md` for the verified component/API/model map.

---

## 9. Frontend architecture verification (2026-11-22)

A fourth read-only auditor inspected `frontend/` only. All citations below were re-checked against the working tree. This section records the complete frontend finding set; §8.6 listed only the API disconnects.

| ID | Sev | Finding | Key evidence |
|----|-----|---------|--------------|
| **F-01** | **Critical** | A hard-coded privileged email (`mbmafrij@gmail.com`) grants owner role in shipped client code regardless of the role returned by `/api/user`. | `context/AppContext.jsx:614-616`, `config/ConfigManager.js:57`, `components/Navbar.jsx:58,209`; owner routes gate on this flag (`App.jsx:92-104`, `owner/pages/Layout.jsx:14-17`). Server authorization is a separate concern and was not verified here. |
| F-02 | High | "AI itinerary" generation calls `POST /api/chat/message`, discards the reply, and always toasts success; the timeline receives empty data. | `pages/TripPlanner.jsx:87-110`, `components/tripPlanner/ItineraryTimeline.jsx:62-84`. |
| F-03 | High | Booking modal has no dialog role, focus trap, Escape handling or initial focus; payment options are clickable `<div>`s (WCAG 2.1.1). | `components/BookingModal.jsx:223-234,298-317,599-627`. |
| F-04 | High | No tests for booking wizard, ChatBot, TripPlanner, owner pages, route guards, a11y or responsive behavior; no coverage thresholds. | `frontend/package.json:6-13`, `vite.config.js:18-23`, `src/test/**`. |
| F-05 | Medium | No catch-all route; owner detection is case-sensitive `startsWith('/Owner')`, so `/owner` renders an empty page. | `App.jsx:38,71-105`. |
| F-06 | Medium | Central endpoint map is consumed by one service only; ~12 call sites use raw strings. | `config/endpoints.js:1-88`, `services/BookingService.js:3,39-87`, raw literals in `AppContext.jsx`, `RoomDetails.jsx`, owner pages. |
| F-07 | Medium | A `localStorage` draft restores `isAvailable`, letting a stale draft skip the availability re-check at submit. | `pages/RoomDetails.jsx:118-136,187,217-224`. |
| F-08 | Medium | "9-Step" booking copy describes a 7-step flow. | `components/BookingModal.jsx:18,22,258-266`. |
| F-09 | Medium | Concierge is keyword→canned-response; backend AI is consulted only for signed-in users, silently. | `components/ChatBot.jsx:31-57,79-100`. |
| F-10 | Medium | Chat log lacks `role="log"`/`aria-live`; input has no programmatic label; toggle never sets `aria-expanded`. | `components/ChatBot.jsx:163-198,238-244,259-270`. |
| F-11 | Medium | Low-opacity text on dark surfaces computes to ≈3.62:1, below WCAG 1.4.3's 4.5:1. | `components/ChatBot.jsx:186-188`; similar in `owner/pages/rooms/AddRoom.jsx:113`, `owner/pages/Layout.jsx:25`. |
| F-12 | Medium | Five components and one CSS file have no runtime import; barrel exports a duplicate legacy alias. | `AIPlannerSection.jsx`, `SocialWall.jsx`, `InvoiceBill.jsx`, `tripPlanner/TripMap.jsx`, `WebThreads.jsx`, `styles/navbar.css`; `components/index.js:18,25,32`. |
| F-13 | Medium | Currency, translation, pricing-breakdown and endpoint helpers are reimplemented in app and test code. | `AppContext.jsx:558-576` vs `services/CurrencyManager.js:49-77`, `TranslationService.js:113-119`; `src/test/utils/helpers.test.js:10-21`. |
| F-14 | Medium | Global room/offer fetches run on every route; failures are toast-only with no inline retry state. | `context/AppContext.jsx:581-603,657-660`; owner pages e.g. `Dashboard.jsx:56-59`. |
| F-15 | Medium | Fixed `h-[560px]` chat panel and `h-screen overflow-hidden` owner shell with always-visible fixed-width sidebar and no mobile breakpoint. | `components/ChatBot.jsx:135`, `owner/pages/Layout.jsx:35`, `components/dashboard/Sidebar.jsx:44-45`. |
| F-16 | Low | Unassociated form labels; unlabeled star-rating buttons; clickable `<img>` close control; no skip link or `<main>` landmark. | `pages/TripPlanner.jsx:194-255`, `pages/MyBookings.jsx:20-35`, `components/HotelReg.jsx:44-47`, `index.html:9-11`, `App.jsx:71`. |
| F-17 | Low | `helpers.test.js` tests inline copies of production helpers; production drift does not fail it. | `src/test/utils/helpers.test.js:3-44`. |

**Positive controls:** Clerk key validation at startup, one provider tree, global `:focus-visible` styling, comprehensive reduced-motion overrides, skeleton/empty states on room listing and room details, and a central endpoint map that exists but is under-adopted.

**Post-audit status note (implementation that followed this phase):** F-01 remains open and is now P0-7 in the roadmap. F-12's `InvoiceBill.jsx` is now imported by the guest portal. The test counts in §8.7 are the audited baseline (94); after the P0 fixes and Phase 3 scaffolding, the local suites run 89 client tests in 12 files and 16 server tests in 4 files. Unresolved F items are carried into `docs/IMPLEMENTATION_ROADMAP.md`.
