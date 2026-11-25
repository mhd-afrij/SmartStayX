# SmartStayX — Dependency Map (Phase 0, verified 2026-11-22)

**Method:** static inspection of `HEAD 99b30fa` plus the current dirty working tree. Read-only; no application code changed.
**Purpose:** the verified map of frontend → API → controller → service → database used by `PROJECT_AUDIT.md` and `IMPLEMENTATION_ROADMAP.md`.
**Notation:** `⚠` = broken/mismatched link, `∅` = no backend counterpart, `↻` = duplicated implementation.

---

## 1. Frontend routes → backend APIs

| Frontend route | Component | Backend calls (source) | State |
|---|---|---|---|
| `/` | `pages/Home.jsx` | `GET /api/rooms` (`context/AppContext.jsx:581`), `GET /api/offers` (`:595`) | ok |
| `/rooms` | `pages/AllRooms.jsx` | none direct; consumes `AppContext` | ok |
| `/rooms/:id` | `pages/RoomDetails.jsx` | `GET /api/rooms/:id` (`:102`), `POST /api/bookings/calculate-price` (`:157`), `/check-availability` (`:188`), `/book` (`:217`), `GET /api/reviews/room/:roomId` (`components/ReviewSection.jsx:59,95`) | ⚠ `/book` affected by C3 |
| `/my-bookings` | `pages/MyBookings.jsx` | `GET /api/bookings/user`, `/create-checkout-session`, `/confirm-checkout-session`, `/cancel`, `/refund-request` (`services/BookingService.js:38-87`), `GET /api/reviews/room/:id` (`:426`) | ⚠ refund ordering H12 |
| `/my-account` | `pages/GuestHub.jsx` | `GET /api/user`, `PUT /api/user/profile`, `GET /api/user/loyalty`; `GET /api/bookings/user`, `POST /calculate-price`, `/check-availability`, `/modify` (`BookingService`); `GET /api/notifications/guest`, `PUT /api/notifications/guest/read-all`, `PUT /api/notifications/guest/:id/read` | new; ⚠ F-01 owner role still client-controlled |
| `/trip-planner` | `pages/TripPlanner.jsx` | `POST /api/chat/message` (`:98`, `tripPlanner/ItineraryTimeline.jsx:68`), `GET /api/hotels/search?city=` (`HotelPicker.jsx:18`) | ⚠ AI reply discarded; no places/itinerary calls |
| global (`!isOwnerPath`) | `components/ChatBot.jsx` | `POST /api/chat/message` (`:85`) | ⚠ H2, ordering D4 |
| `/Owner` | `owner/pages/Dashboard.jsx` | `GET /api/bookings/hotel?hotelId` (`:41`) — ⚠ C2 IDOR; `POST /api/rooms/toggle-availability` (`:68`); `DELETE /api/bookings/owner/:id` (`:94`); `PATCH /api/bookings/owner/:id/status` (`:135`); `POST /api/maintenance/report` (`:115`) — ∅ no server route | ⚠ |
| `/Owner/hotel-management` | `HotelManagement.jsx` | `GET /api/hotels/owner`, `PUT /api/hotels/:id`, `DELETE /api/hotels/:id` | ⚠ H5 |
| `/Owner/add-room`, `/Owner/list-room` | `rooms/AddRoom.jsx`, `ListRoom.jsx` | `POST /api/rooms`, `GET /api/rooms/Owner`, `PUT /api/rooms/:id`, `DELETE /api/rooms/:id` | ok |
| `/Owner/offers` | `ManageOffers.jsx` | `/api/offers`, `/api/offers/owner`, `/api/offers/:id` | ⚠ unbounded discount |
| `/Owner/payments` | `PaymentManagement.jsx` | `/api/bookings/hotel`, `/api/bookings/handle-refund`, `/api/bookings/owner/update-payment` | ⚠ C2, H12 |
| `/Owner/staff-management` | `StaffManagement.jsx` | `/api/services/staff*` | ok |
| `/Owner/service-management` | `ServiceManagement.jsx` | `/api/services/request`, `/update-status`, `/stats`, `/history` | ok |
| `/Owner/reviews` | `ReviewsManagement.jsx` | `GET /api/reviews/owner`, `PATCH /api/reviews/:reviewId/visibility` | ok |
| `/Owner/testimonials` | `TestimonialsManagement.jsx` | `/api/testimonials/owner`, `/api/testimonials/:id`, `/visibility` | ⚠ no hotel scoping |
| `/Owner/destinations` | `DestinationManagement.jsx` | `/api/destinations*` | ⚠ H1 |
| dashboard notification bell | `components/dashboard/Navbar.jsx` | `GET /api/notifications`, `PUT /:id/read`, `PUT /read-all` (`:62,79,96`) | ⚠ H3, owner-scoped only |

**Guest portal (Phase 3):** `/my-account` covers profile editing, reservation tabs, modification preview/confirm, invoices/receipts, backend-backed loyalty and guest notifications. It is lazy-loaded so `react-dom/server` (used only by `InvoiceBill` printing) stays out of the main bundle. `MyBookings.jsx` remains the Stripe return/review/refund page. Residual gaps: no integration tests for cross-guest access, and F-01 (hard-coded owner email) is still open.

---

## 2. Backend mount → controller → service/model

Mounts are defined in `backend/server.js:119-134`; webhooks at `:50-61`.

| Mount | Router | Controller | Service / model |
|---|---|---|---|
| `POST /api/bookings/stripe-webhook` | inline | `bookingController.stripeWebhook` | `WebhookLog`, `bookingService.confirmPayment`, `notificationHelper` — ⚠ C5, C6 |
| `POST /api/clerk` | inline | `clerkWebhooks` | `User` — ⚠ H13 |
| `/api/user` | `userRoutes.js:10-15` | `userController` (incl. `getGuestLoyalty`) | `User`, `Booking` (loyalty count) |
| `/api/hotels` | `hotelRoutes.js:11-23` | `hotelController` | `Hotel`, `User` — ⚠ H5 |
| `/api/rooms` | `roomRoutes.js:13-27` | `roomController` | `roomService` → `Room`, `Hotel`, Redis cache — ⚠ C1 |
| `/api/bookings` | `bookingRoutes.js:12-40` | `bookingController` | `bookingService` → `Booking`, `Room`, `Offer`, Redis lock, Stripe — ⚠ C2–C6, H9, H10 |
| `/api/offers` | `offerRoutes.js:10-18` | `offerController` | `Offer` — ⚠ C1 |
| `/api/services` | `serviceRoutes.js:19-35` | `serviceController` | `Staff`, `ServiceRequest`, `Hotel` |
| `/api/chat` | `chatRoutes.js:10-12` | `chatController` | `ChatLog`, `SupportConversation`, `Booking`, OpenAI fetch — ⚠ H2 |
| `/api/recommendations` | `recommendationRoutes.js:9` | `recommendationController` | `Booking`, `Room` |
| `/api/support` | `supportRoutes.js:9-17` | `supportController` | `SupportConversation`, `Booking` |
| `/api/testimonials` | `testimonialRoutes.js:9-15` | `testimonialController` | `Testimonial`, `Hotel` |
| `/api/reviews` | `reviewRoutes.js:14-20` | `reviewController` | `Review`, `Booking`, `Room` |
| `/api/notifications` | `notificationRoutes.js:24-26` (`/guest*`) + `:29-33` (owner) | `notificationController` | `Notification` — owner-scoped (`hotel`), guest-scoped (`user`); ⚠ H3 fixed for owner routes |
| `/api/places` | `placesRoutes.js:8-10` | `placesController` | Google Places fetch, Redis cache, `TripItinerary` |
| `/api/routes` | `transportRoutes.js:8` | `placesController` | Google Directions fetch |
| `/api/destinations` | `destinationRoutes.js:16-24` | `destinationController` | `Destination`, Cloudinary — ⚠ C1, H1 |
| `/api/itinerary` | `itineraryRoutes.js:9-11` | `placesController` | `TripItinerary` |

**No mounts exist for:** `/api/auth/*`, `/api/maintenance/*`, guest notifications, loyalty, invoices/receipts.

---

## 3. Database map

| Model | Key fields | Indexes | Relations | Notes |
|---|---|---|---|---|
| `User` (`models/User.js:6-28`) | `_id` = Clerk ID string, `role` enum, `profile.preferences`, `recentSearchedCities` | none | 1:N `Hotel`, `Booking`, `Review` | `email`/`username` required but not unique |
| `Hotel` (`:6-27`) | `owner` ref User, `city`, `pricingRules`, `seasonalOverrides`, `lengthOfStayDiscounts` | none | 1:N `Room`, `Staff`, `Booking` | owner-scoping done in controllers |
| `Room` (`:6-16`) | `hotel` ref, `pricePerNight`, `isAvailable` | none | N:1 `Hotel`, 1:N `Booking` | denormalized `hotelName/Address/City` can go stale |
| `Booking` (`:6-38`) | `user` string ref, `room`/`hotel` ObjectId, dates, `totalPrice`, `status` 6-value enum, `holdExpiresAt`, `idempotencyKey`, `isPaid`, `refundStatus` | `{idempotencyKey:1}` **not unique** | N:1 User/Room/Hotel/Offer | ⚠ C3 (`priceMultiplier min:1`), no compound overlap index |
| `Offer` (`:6-16`) | `room`/`hotel`/`owner` as **String** refs, `discountPercent` | none | N:1 Room/Hotel | no min/max on discount; ref type mismatch |
| `Review` (`:6-24`) | `user`, `room`, `hotel`, `booking`, `rating`, `isVisible` | unique `{user,room}`, `{room,createdAt:-1}` | N:1 User/Room/Booking | unique index blocks repeat-stay reviews |
| `Staff` (`:6-16`) | `hotel` ref, `role` enum, `assignedRequests` | none | N:1 Hotel | |
| `ServiceRequest` (`:6-25`) | `guest`, `hotel`, `room`, `staffAssigned`, `status` | none | N:1 User/Hotel/Room/Staff | |
| `Notification` (`:6-22`) | `hotel` ref, optional `user` string ref, `type` 9-value enum, `isRead` | `{hotel,createdAt:-1}`, `{hotel,isRead:1}`, `{user,createdAt:-1}`, `{user,isRead:1}` | N:1 Hotel, N:1 User | `user` added for guest-scoped notifications; `reservation_change` type added |
| `SupportConversation` (`:25-41`) | `guest`, `hotel`, `booking`, `messages[]`, `status` | `{guest,createdAt:-1}`, `{hotel,status:1}` | N:1 User/Hotel/Booking | access checked in supportController, bypassed in chatController (H2) |
| `ChatLog` (`:6-15`) | `user`, `message`, `reply`, `intent`, `metadata` | `{user,createdAt:-1}` | N:1 User | |
| `TripItinerary` (`:22-32`) | `user`, `tripId`, `items[]` | unique `{user,tripId}` | N:1 User | |
| `Destination` (`:5-13`) | `name` unique, `hotelCount` as String | unique `{name:1}` | standalone | write routes unauthorised (H1) |
| `Testimonial` (`:6-14`) | `name`, `rating`, `isVisible`, `createdBy` | none | N:1 User | no hotel scope |
| `WebhookLog` (`:6-10`) | `eventId` unique, `payload` | unique `{eventId:1}` | standalone | Stripe only; check-then-create race |

No model defines hooks or plugins. No `Decimal128` money fields. No model-level `pre('save')` validation beyond schema constraints.

---

## 4. Cross-layer contracts that must stay in sync

| Contract | Locations | Status |
|---|---|---|
| Booking statuses | `backend/constants/bookingStatuses.js:3-23` (6); `backend/models/Booking.js:19-23` (6 enum); `frontend/src/constants/bookingStatuses.js:2-13` (4); `frontend/src/constants/index.js:36-43` (5); `frontend/src/components/ui/StatusBadge.jsx:6-83` (15) | ↻ four divergent copies |
| Payment status | `Booking.js:27` boolean `isPaid`; client boolean in `constants/bookingStatuses.js:9-13`, strings in `constants/index.js:45-51` | ↻ incompatible |
| Pricing rules | authoritative `backend/config/bookingConfig.js:4-99`; display-only `frontend/src/constants/pricingConfig.js:5-18` and `ConfigManager.js:48-53`; different env var names (`BOOKING_*` vs `VITE_*`) | ↻ values documented wrongly |
| Repeat-guest discount | `bookingConfig.js:82-84` default `0.05`; consumed in `bookingService.js:212-217` | single source (only real loyalty rule) |
| Messages | `backend/constants/messages.js:3-57`; `frontend/src/constants/messages.js:2-27`; inline strings in `ChatBot.jsx:31-46`, `AppContext.jsx:76-166` | ↻ three copies |
| Route strings | `frontend/src/config/endpoints.js:1-88` (mostly unwired/wrong); inline axios strings throughout client; `backend/routes/*` | ↻ only `BookingService.js` uses the map |
| Auth identity | `req.user._id` (`serviceController.js:19-20`, `bookingController.js:178`) vs `req.auth().userId` (`roomController.js:9-12`, `bookingController.js:590-591`); equal only because `User._id` is the Clerk ID | fragile |

---

## 5. External services

| Service | Entry point | Env keys | Failure behavior |
|---|---|---|---|
| MongoDB | `config/db.js:5-26` | `MONGODB_URI` | startup exits; transactions require replica set |
| Redis | `utils/redisClient.js:19-29,66-157` | `REDIS_URL` (default localhost) | cache skipped; **booking creation returns 409** |
| Stripe | `utils/stripeUtil.js:6-16` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `FRONTEND_URL` | JSON errors; webhook 500; refund ordering H12 |
| Clerk | `server.js:8,96-107`, `middleware/authMiddleware.js:8-151` | `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` (missing from `.env.example`), `CLERK_WEBHOOK_SECRET` | middleware disabled with stub; `protect` still blocks but returns 200 |
| Cloudinary | `config/cloudinary.js:2-21` | 3 keys | **missing credentials stop the whole API** |
| OpenAI | `chatController.js:9-54` | `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` | falls back to rule reply; no timeout |
| Google Places | `placesController.js:6,76-88,171-177` | `GOOGLE_API_KEY` (read at import) | `missing_key` payload; no `response.ok` check; no timeout |

---

## 6. Package inventory notes

- Client: React 19.3.1, Vite 7.2.4, Vitest 4.1.8, Tailwind 4.1.18, Clerk 5.58.1. Unused: `@tanstack/react-table`, `react-is`, `happy-dom`.
- Server: Express 5.2.1, Mongoose 9.0.2, ioredis 5.10.1, Stripe 18.5.0, Zod 3.23.2. Unused: `lodash`.
- `@clerk/express` optional React 19.3.1 peer forces `npm ci --legacy-peer-deps` on the server in CI (`.github/workflows/main.yml:47-48`).
- CI Node 20 action runtime is deprecated (runner forces Node 24); no deploy job. `backend/vercel.json` is not consumed by CI and conflicts with `app.listen()`.
