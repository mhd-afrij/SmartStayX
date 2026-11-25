# SmartStayX — Implementation Roadmap

**Created:** 2026-11-22 (Phase 0 verification)  
**Source of truth:** `docs/PROJECT_AUDIT.md` §8, `docs/DECISIONS.md` implementation status, `docs/DEPENDENCY_MAP.md`.  
**Ordering rule:** fix deployment-breaking and money/data-integrity defects before adding features. Every item lists the verified finding it closes.

---

## Risk key

| Class | Definition |
|---|---|
| **Critical** | Prevents deployment, exposes another tenant's data, or corrupts/loses money or bookings. |
| **High** | Broken workflow, authorization gap, invalid deployment model, or materially false operational documentation. |
| **Medium** | Performance, consistency, cost or maintainability risk with a limited blast radius. |
| **Low** | Dead code, documentation drift, cosmetic defects. |

---

## P0 — Unblock deployment and booking integrity (Critical)

| # | Task | Closes | Acceptance check |
|---|------|--------|------------------|
| P0-1 | Fix the case-sensitive upload middleware import in four route files (rename file or imports; one canonical casing). | C1 | `node -e "Promise.all(['./routes/hotelRoutes.js',...].map(import))"` succeeds on a case-sensitive filesystem; add to CI. |
| P0-2 | Scope `GET /api/bookings/hotel` to hotels actually owned by `req.user`/`req.auth().userId`; return empty/403 for unknown or foreign IDs. | C2 | Test: authenticated user A requesting B's hotel ID receives no bookings or rooms. |
| P0-3 | Change `Booking.priceMultiplier` to allow `< 1` (min 0), then verify all eight pricing rules persist correctly. | C3 | Runtime validation of `priceMultiplier: 0.9` passes; discounted create/modify round-trip succeeds. |
| P0-4 | Convert `booking.room._id` to a string (or relax `checkAvailability`'s guard) in `modifyBooking`; reset `holdExpiresAt` and regenerate `idempotencyKey` on modification. | C4, §8.5 | Test: modify a confirmed booking's dates with no overlap error; response contains new dates and price. |
| P0-5 | Re-check `status !== EXPIRED` and `holdExpiresAt > now` inside `confirmPayment` and both confirmation controllers; reject payment after hold expiry. | C5 | Test: expired hold cannot be confirmed via webhook or `/confirm-checkout-session`. |
| P0-6 | Make Stripe webhook processing atomic: write `WebhookLog` only after successful confirmation, and return non-2xx on processing failure so Stripe retries. | C6 | Test: forced `confirmPayment` failure leaves no log entry and returns 500. |
| P0-7 | Remove the hard-coded owner email from `AppContext.jsx`, `ConfigManager.js` and `Navbar.jsx`; trust only the role from `/api/user`. | F-01 | Grep finds no privileged email literal; owner UI requires `role === "hotelOwner"`. |

**Gate:** no Phase 3 work starts until P0-1 … P0-7 are merged and their tests pass.

**Status (2026-11-22):** P0-1 (file renamed via `git mv`), P0-2, P0-3, P0-4, P0-5 and P0-6 are implemented in the working tree with source-assertion regression tests (`backend/test/bookingIntegrity.test.js`, `bookingHold.test.js`). P0-7 is **not** implemented. C2/C5/C6 are guarded by source assertions, not full integration tests with a live DB/Stripe — see the residual-risk note at the end.

---

## P1 — Authorization, guest data and deployment model (High)

| # | Task | Closes |
|---|------|--------|
| P1-1 | Add role/ownership checks to destination create/update/delete (H1). | H1 |
| P1-2 | Reuse `canAccessConversation` in `chatController.sendChatMessage` (H2). | H2 |
| P1-3 | Fix `notificationController.markAsRead` undefined variable (H3). | H3 |
| P1-4 | Return 401 from `protect`; stop silently disabling Clerk; add `CLERK_PUBLISHABLE_KEY` to `.env.example` (H4). | H4 |
| P1-5 | Make hotel deletion refund-aware or block deletion when paid bookings exist; clean cross-collection references (H5). | H5 |
| P1-6 | Route all errors through `errorHandler`; remove raw `error.message` responses (H6). | H6 |
| P1-7 | Validate uploaded content server-side and delete temp files after Cloudinary (H7). | H7 |
| P1-8 | Choose one deployment model: either serverless handler export or long-running process; align `vercel.json`, remove module-load `app.listen()` for serverless, or delete the unused Vercel config (H8). | H8 |
| P1-9 | Implement real idempotency: accept client key, unique index, dedupe on create; document the contract (H9). | H9 |
| P1-10 | Make Redis optional for booking via a documented single-instance lock fallback or fail startup explicitly; update `DEPLOYMENT_GUIDE.md` (H10). | H10 |
| P1-11 | Remove `/api/maintenance/report` call or implement the endpoint (H11). | H11 |
| P1-12 | Reorder refund: persist DB state before calling Stripe, with compensation on failure (H12). | H12 |
| P1-13 | Handle Clerk `user.deleted` by anonymizing or cascading dependent records (H13). | H13 |
| P1-14 | Replace stale test counts and endpoint lists in `README.md`, `TEST_REPORT.md`, `API_REFERENCE.md`, `IMPLEMENTATION_PROGRESS.md` (H14, H15). | H14, H15 |
| P1-15 | Upgrade CI to a supported Node/action runtime, pin runner image, add import-resolution check (H8/C1). | CI |
| P1-16 | Make the booking modal a real dialog (role, `aria-modal`, Escape, focus trap, initial focus) and replace clickable payment `<div>`s with buttons (F-03). | F-03 |
| P1-17 | Apply the AI itinerary response, or remove the AI claim; fix the second discarded call in `ItineraryTimeline.jsx` (F-02, F-09). | F-02, F-09 |
| P1-18 | Add chat log semantics, labelled input and `aria-expanded`; lift low-opacity text to ≥4.5:1 contrast (F-10, F-11). | F-10, F-11 |
| P1-19 | Re-validate availability on booking submit regardless of the localStorage draft; correct the "9-step" copy (F-07, F-08). | F-07, F-08 |
| P1-20 | Add a catch-all route, case-insensitive owner detection, inline retry states for global fetches, and a viewport-capped chat panel (F-05, F-14, F-15). | F-05, F-14, F-15 |

---

## P2 — Consistency, performance and shared contracts (Medium)

1. Add compound `{room, checkInDate, checkOutDate, status}` index, plus `hotel`, `user`, `holdExpiresAt` indexes on `Booking`; add indexes to `Room`, `Hotel`, `Offer`, `Staff`, `ServiceRequest`.
2. Bind all pricing reads to the transaction session; add transactions to confirmation, cancellation, refund and status updates.
3. Make the Redis lock date-range aware or document the per-room trade-off; verify extension result; release explicitly on payment/cancel; reconcile TTL with hold window.
4. Replace check-then-create webhook idempotency with an atomic insert; add a Clerk event log.
5. Invalidate all room caches (including `rooms:trending`) on creates, updates, deletes and booking events.
6. Store money as integer minor units or `Decimal128`; carry currency on `Booking`; use UTC consistently for weekend detection.
7. Consolidate the four booking-status copies and two payment-status representations into one shared contract; generate client constants from server where practical.
8. Consolidate FX and translation tables into one source per concern.
9. Add Zod validation to the ~30 unvalidated write endpoints; bound `Offer.discountPercent`.
10. Add origin allowlist to CORS, remove `Origin` fallback for Stripe redirect URLs, add dedicated rate limits to Places/Routes proxies, exempt webhooks from the global limiter or raise its ceiling.
11. Add timeouts to all outbound `fetch` calls; check `response.ok` in Places proxy.
12. Fix or delete stale client endpoint map entries; ensure all client API calls use one resolver.

---

## P3 — Guest Experience Hub (requested Phase 3)

**Dependencies:** P0-3, P0-4, P1-3, P1-5, P1-6 and a new guest-scoped notification API. User decisions (2026-11-22): fix blockers first; add guest-scoped notifications; show only backend-backed loyalty benefits.

| # | Feature | Implementation scope | Risk |
|---|---------|---------------------|------|
| P3-1 | Guest profile | Use existing `GET /api/user` and `PUT /api/user/profile`; extend the controller/schema only for missing fields (profile image URL, travel preferences, preferred room types/amenities, special requests). Every read/write scoped to the authenticated user. | High |
| P3-2 | Reservation management | New `/account/reservations` page with Upcoming / Current (`CONFIRMED`, `checked_in`) / Completed (`checked_out`) / Cancelled tabs sourced from `GET /api/bookings/user`; detail view with full price breakdown. No owner endpoint (`/api/bookings/hotel`) may be used. | High |
| P3-3 | Reservation modification | Wire a guest modify form to the repaired `POST /api/bookings/modify`: date/guest changes → `calculate-price` + `check-availability` → show price delta and any charges → explicit confirm. Ownership enforced server-side before any change. | Critical |
| P3-4 | Invoices and receipts | Connect existing `components/InvoiceBill.jsx:8-452` to guest bookings; printable invoice and downloadable receipt generated client-side from the booking's own data; display `isPaid` and `refundStatus`. No new invoice API unless persistence is required. | Medium |
| P3-5 | Loyalty (backend-backed only) | Derive from the guest's own booking history: eligible repeat-guest discount from `BOOKING_REPEAT_GUEST_DISCOUNT` and length-of-stay tiers from existing config. Show booking history and progress toward the next *existing* tier. No points, tiers or benefits that the backend does not enforce. | Medium |
| P3-6 | Guest notifications | Add guest-scoped `Notification` records keyed by `user` (not only `hotel`) and authenticated `/api/notifications/guest` read + mark-read endpoints; emit on booking confirmation, payment update, reservation change and upcoming check-in. Fix H3 as part of this work. | High |
| P3-7 | UI states and responsive/a11y | Every data view gets loading skeletons, error with retry, empty state and success feedback; mobile-first layout; keyboard-accessible tabs/modals with focus management and labelled controls. | Medium |
| P3-8 | Tests | Route guards for all guest operations, cross-guest IDOR attempts, modify price/availability flow, invoice rendering, notification scoping, and UI state coverage. | High |

**Status (2026-11-22):** P3-1 … P3-7 have a first implementation in `frontend/src/pages/GuestHub.jsx` at route `/my-account` (linked from the navbar), backed by `GET /api/user`, `PUT /api/user/profile`, `GET /api/user/loyalty`, `GET /api/bookings/user`, `POST /api/bookings/{calculate-price,check-availability,modify}` and `GET/PUT /api/notifications/guest*`. P3-8 is partial: grouping/pricing and hold-expiry unit tests exist, but no cross-guest IDOR integration tests. P1-5 (paid-hotel deletion) and P1-6 (raw error messages) remain open, so the portal must not be treated as production-ready.

---

## P4 — Cleanup (Low)

- Delete unused helpers, constants and packages listed in `PROJECT_AUDIT.md` §8.5.
- Reconcile the three design palettes (`DECISIONS.md`, `DESIGN_SYSTEM.md`, `tokens.css`) into one; then implement Decision 1 or amend the decision.
- Complete or formally retire Decisions 3–5 (component library, AI dual mode, nine-phase booking).
- Remove `mockups/` and other untracked scratch files from the repository once reviewed.

---

## Prioritized implementation plan (execution order)

1. **P0-1 … P0-7** — Critical deployment, booking/money integrity and hard-coded-identity fixes, each with a regression test. (Gate.)
2. **P1-3, P1-4, P1-2, P1-1, P1-6** — Authentication, authorization and error-handling fixes that every guest operation depends on.
3. **P3-1, P3-2** — Guest profile and reservation management on the now-trusted APIs.
4. **P3-6** — Guest notification API and emission points.
5. **P3-3** — Reservation modification UI on the repaired endpoint.
6. **P3-4, P3-5** — Invoices/receipts and backend-backed loyalty.
7. **P3-7, P3-8** — States, responsive/a11y and regression tests (tests accompany each step above; this is the final sweep).
8. **P1-7 … P1-20** — Remaining deployment, payment-ordering, documentation and frontend a11y work.
9. **P2-1 … P2-12** — Consistency, performance and shared-contract consolidation.
10. **P4** — Cleanup and decision reconciliation.

**Deferred by explicit user decision:** no new loyalty tier/points model; loyalty shows only discounts the backend already enforces.

**Residual risk:** the C2/C5/C6 regression guards assert source structure, not live behavior with MongoDB/Stripe; full integration tests and a Linux case-sensitive import check are still required before release. `P0-7` (hard-coded owner email) is deliberately left unimplemented in this pass because it changes existing owner-role behavior and needs a product decision on how the privileged account is provisioned.
