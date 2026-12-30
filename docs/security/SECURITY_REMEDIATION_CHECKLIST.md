# SmartStayX Security Remediation Checklist

Verification = automated tests and static/dependency audits (no destructive live exploitation performed).

| ID | Severity | Finding | Status | Verification |
|---|---|---|---|---|
| SS-01 | High | Unscoped payment list for hotel staff/owners | Fixed | `multiTenantIntegration.test.js`, `tenantIsolation.test.js`; `npm test` 131/131 |
| SS-02 | High | Cross-tenant payment read by id / by booking | Fixed | `multiTenantIntegration.test.js`, `tenantIsolation.test.js` |
| SS-03 | High | Cross-tenant refund and concurrent refund race | Fixed | `multiTenantIntegration.test.js`, `tenantIsolation.test.js` |
| SS-04 | High | Unscoped invoice list / access | Fixed | `multiTenantIntegration.test.js`, `tenantIsolation.test.js` |
| SS-05 | High | Host-header link and cache poisoning | Fixed | `hostHeaderSecurity.test.js` (behavioural) |
| SS-06 | Medium | Payment intent for any booking; idempotency leak; no paid check | Fixed | `multiTenantIntegration.test.js` |
| SS-07 | Medium | Invoice generated before access check | Fixed | `tenantIsolation.test.js` |
| SS-08 | Medium | AI service open when secret empty | Fixed | `ai-service/tests/test_security.py` (60/60) |
| SS-09 | Low | Stripe return URL from `Origin` header | Fixed | `npm test` 131/131 |
| SS-10 | Low | Itinerary item input not validated | Fixed | `npm test` 131/131 |
| SS-11 | Low | Path injection in AI backend client | Fixed | `ai-service/tests/test_security.py` |
| SS-12 | Low | Swagger exposed in production | Fixed | `server.js` gated by `NODE_ENV`/`ENABLE_API_DOCS` |
| SS-13 | Medium | ML service unauthenticated & unvalidated inputs (NaN/Inf/500s) | Fixed | `ml-service/tests/test_ml.py` (6/6 passed) |
| SS-14 | Medium | Upload middleware lacked magic-byte signature verification | Fixed | `uploadHardening.test.js` (behavioural) |
| SS-15 | High | Frontend transitive `es-toolkit` (`GHSA-mc5p-3gj7-h877`) | Fixed | Upgraded to `1.54.0`; `npm audit --omit=dev` 0 vulns; Vitest 128/128, build pass |
| SS-16 | Low | Planner discovery endpoints lacked dedicated rate limiting | Fixed | `plannerDiscoveryLimiter` (60 req/min) in `plannerRoutes.js`; `npm test` 131/131 |
| OR-01 | Medium | Any `HOTEL_OWNER` can edit/delete global `Destination` records | **Open** | Needs product decision (`SUPER_ADMIN` only vs ownership) |
| OR-02 | Low | `error.message` returned by some controllers | **Open** | Standardized only in global `errorHandler.js` |
| OR-03 | Low | Booking concurrency relies on Redis lock + tx (no DB `BookingNight` constraint) | **Open** | Verified fail-closed 409 in `bookingConcurrency.test.js` |
| OR-04 | Info | `protect` returns HTTP 200 `{ success: false }` instead of 401 | **Open** | Requires coordinated frontend/test migration |

## Deployment settings required

- `PUBLIC_API_URL` (backend)
- `AI_SERVICE_SECRET` (backend + ai-service) and `APP_ENV=production` (ai-service)
- `ML_SERVICE_SECRET` and `APP_ENV=production` (ml-service)
- `FRONTEND_URL` (comma-separated origin allowlist)
- `REDIS_URL` (`rediss://` authenticated private Redis) and `MONGODB_URI`
- `ENABLE_API_DOCS=true` only if Swagger should be public

