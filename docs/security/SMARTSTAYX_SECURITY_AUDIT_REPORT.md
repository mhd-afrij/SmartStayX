# SmartStayX Security Audit Report

Branch: `feature/ai-travel-itinerary` (not changed). Nothing committed, pushed or merged.
Method: manual code tracing from route to database query using the installed `hunt-*` skills, plus automated regression tests. **No live attack testing, no production data, no secrets printed.**

## 1. Executive summary

The audit found **12 confirmed issues** (0 Critical, 5 High, 3 Medium, 4 Low) and fixed all 12. The most serious class was **broken tenant isolation in payments and invoices**: any hotel owner/manager/staff user could list every hotel's payments and invoices, read any payment, and refund any payment. Booking creation, Stripe amount handling, webhook verification, sockets, uploads, CORS and XSS sinks were reviewed and held up.

Several areas are **not fully verified** (see section 10). This is not a claim that the application is fully secure.

## 2. Architecture and scope

| Component | Reviewed |
|---|---|
| Express backend (`backend/`): all route files, auth middleware, payment/invoice/booking/room/offer/review/support/service/notification/destination/planner/places controllers, upload middleware, Socket.IO | Yes |
| FastAPI AI service (`ai-service/app`): entrypoint auth, schemas, backend client, tools, RAG scoping, MCP server | Yes |
| Frontend (`frontend/src`): storage use, `document.write` sinks, env keys, dependency audit | Partly |
| Flask ML service (`ml-service/`) | **No** |
| Docker / deployment configs | **No** (none found at repo level) |
| Live services (MongoDB, Redis, Stripe, Clerk) | **No** |

## 3. Controls reviewed and found sound

- Stripe: amounts come from server-side `booking.totalPrice`; webhook signature verified on raw body; webhook events de-duplicated; confirm-session checks amount.
- Booking creation: Redis lock plus Mongo transaction overlap check; fails closed if Redis is unavailable.
- Rooms, offers, reviews, support, service requests, notifications: ownership checked inside controllers.
- Hotel update/delete: `enforceHotelAccess` plus permission checks.
- Operations (front desk): `ownerId` is taken from `req.user`; Zod validators strip unknown keys so a body `ownerId` cannot override it.
- CORS allowlist from `FRONTEND_URL`; helmet; mongo-sanitize; global rate limit.
- Socket.IO: Clerk token required; hotel room join is permission-checked.
- Frontend: `document.write` print paths escape their input; no tokens in `localStorage`.
- Backend `npm audit --omit=dev`: 0 vulnerabilities.
- AI service: Clerk token is request-scoped and never part of the LLM tool schema; RAG chunks are filtered to `global` plus the requested hotel.

## 4. Findings

| ID | Severity | Component | Finding | Status |
|---|---|---|---|---|
| SS-01 | High | `paymentController.listPayments` | For non-guest, non-admin users without `assignedHotelId` (typical hotel owners) the filter was `{}`, returning every tenant's payments. | Fixed |
| SS-02 | High | `paymentController.getPaymentById`, `getPaymentsByBooking` | Only guests were ownership-checked; any staff/owner could read any hotel's payments. | Fixed |
| SS-03 | High | `paymentController.refundPayment` | Any role with `payments:refund` could refund another hotel's payment. Two concurrent calls could both pass the status check. | Fixed (tenant check, atomic claim) |
| SS-04 | High | `invoiceController.listInvoices`, `canAccessInvoice` | Same unscoped-filter flaw for invoices. | Fixed |
| SS-05 | High | Host header (`placesController`, `itineraryController`, `travelController`, `plannerRoutes`, `plannerService`) | Photo URLs were built from the client `Host` header and cached in a shared key: cache/link poisoning across users. | Fixed (`utils/publicUrl.js`, cache key includes base URL) |
| SS-06 | Medium | `paymentController.createPaymentIntent` | Non-guest roles could create intents for any booking; idempotency-key lookup could return another tenant's payment; no already-paid check. | Fixed |
| SS-07 | Medium | `invoiceController.getInvoiceById/downloadInvoicePdf` | An invoice was generated from any booking id before the access check ran. | Fixed |
| SS-08 | Medium | `ai-service/app/main.py` | `AI_SERVICE_SECRET` empty meant the service accepted unauthenticated callers in every environment. | Fixed (fails closed when `APP_ENV` is production/prod/staging) |
| SS-09 | Low | `bookingController.createCheckoutSession` | Stripe return URL fell back to the request `Origin` header (open redirect). | Fixed |
| SS-10 | Low | `placesController.upsertItineraryItem` | No type/length validation; arbitrary `photoUrl` stored. | Fixed |
| SS-11 | Low | `ai-service/app/services/backend_client.py` | Model-supplied ids were interpolated into URL paths (`../`, `?`, `#`). | Fixed (strict id allowlist) |
| SS-12 | Low | `backend/server.js` | Swagger UI and `openapi.json` exposed in production. | Fixed (hidden unless `ENABLE_API_DOCS=true`) |

CVSS 4.0 scores were not computed: no live exploitation evidence was gathered, so severities are qualitative.

Exploitability notes: SS-01 to SS-04 need only a valid hotel-staff/owner account and a plain `GET`/`POST` with another tenant's id (or no id for the list endpoints). They are exploitable by reading the code path; they were not exercised against a running instance.

## 5. Remediation details

- New `backend/utils/tenantAccess.js`: `getAccessibleHotelIds`, `canAccessHotel`, `tenantFilter` (SUPER_ADMIN unrestricted, guests own records, staff/owners only assigned or owned hotels, never an empty filter).
- `paymentController.js`: uses the helper for list, read, refund and intent creation; refund claim is `findOneAndUpdate` on `refundStatus != PROCESSING`, reset to `FAILED` if Stripe errors.
- `invoiceController.js`: helper for list and access; invoices generated only after booking access is proven.
- `backend/utils/publicUrl.js` plus `PUBLIC_API_URL` (documented in `backend/.env.example`).
- AI service: `app_env` setting, fail-closed key check, id allowlist.

## 6. Regression tests

| Suite | Command | Result |
|---|---|---|
| Backend | `cd backend && npm test` | 126 tests, 126 pass, 0 fail, 0 skipped |
| AI service | `cd ai-service && .\venv\Scripts\python.exe -m pytest tests -q` | 60 passed |
| Frontend | not run (no frontend source changed this round) | n/a |

New tests: `backend/test/tenantIsolation.test.js` (behavioural tests for the helper; source-level assertions for the controller patterns), `backend/test/hostHeaderSecurity.test.js`, `ai-service/tests/test_security.py`.

Limitation: the controller-level tests assert the code shape, not live HTTP behaviour with a seeded database. There are no end-to-end cross-tenant request tests.

## 7. Remaining risks (not fixed)

| ID | Severity | Issue |
|---|---|---|
| OR-01 | Medium | `Destination` is a global catalog; any `HOTEL_OWNER` can update or delete any destination (`destinationRoutes.js`). Needs a product decision (SUPER_ADMIN only, or add `createdBy`). Not changed because the owner UI uses it. |
| OR-02 | Low | Many controllers return `error.message` to clients (information disclosure outside production). The global handler hides it in production. |
| OR-03 | Low | Uploads check extension and client MIME only, with no magic-byte check. SVG is blocked. |
| OR-04 | Low | Double-booking protection relies on the Redis lock; there is no database-level constraint. |
| OR-05 | Low | Frontend `npm audit` reports 2 high issues in transitive `es-toolkit`. `npm audit fix` is available but was not applied to avoid lockfile churn. |
| OR-06 | Info | `protect` answers unauthenticated requests with HTTP 200 and `success:false` rather than 401. |
| OR-07 | Info | Planner endpoints `/destinations/autocomplete` and `/places/search` rely only on the global rate limiter. |

## 8. Not verified

Flask `ml-service`, Docker/infra, Redis/MongoDB network exposure, live Clerk token edge cases, concurrent booking under load, prompt-injection testing against the live Gemini model, and RAG document ingestion (no upload path was found in `ai-service/app`).

## 9. Recommendations

Add integration tests with a seeded two-hotel database for every tenant-sensitive route; adopt `tenantAccess` for any future hotel-scoped endpoint; resolve OR-01; add magic-byte checks; set `APP_ENV=production`, `AI_SERVICE_SECRET` and `PUBLIC_API_URL` in deployment.

## 10. Production readiness

**Not yet production-ready.** The confirmed High issues are fixed in the working tree (uncommitted), but they need review, a commit, and live cross-tenant testing. OR-01 and the unverified areas above remain open.
