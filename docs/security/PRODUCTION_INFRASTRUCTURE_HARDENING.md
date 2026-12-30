# SmartStayX — Production Infrastructure Hardening Guide

This document defines the deployment, network-isolation, TLS, authentication, and health-check requirements for all SmartStayX runtime services.

## 1. Service Topology & Network Exposure

| Service | Default Port | Public Exposure | Binding / Network Policy |
|---|---|---|---|
| Frontend (Vite static build) | `443` (CDN / Reverse Proxy) | **Public** | HTTPS only; CSP & HSTS at edge |
| Express Backend (`backend/server.js`) | `3000` | **Reverse Proxy Only** | Behind TLS-terminating proxy (`trust proxy = 1`); CORS restricted to `FRONTEND_URL` |
| AI Service (`ai-service/app/main.py`) | `8000` | **Private Only** | Bind `127.0.0.1` or private VPC subnet; never expose publicly |
| ML Service (`ml-service/app.py`) | `5001` | **Private Only** | Bind `127.0.0.1` or private VPC subnet; never expose publicly |
| MongoDB | `27017` / Atlas | **Private Only** | TLS + SCRAM-SHA-256 auth + IP/VPC allowlist only |
| Redis | `6379` | **Private Only** | TLS (`rediss://`) + `requirepass`/ACL + private VPC only |

## 2. TLS & Transport Security

- **External Traffic:** Terminate TLS 1.2+ at the load balancer/reverse proxy (`PUBLIC_API_URL` and `FRONTEND_URL` must use `https://` in production).
- **MongoDB:** Use `mongodb+srv://` or `tls=true` with certificate validation enabled.
- **Redis:** Use `rediss://` in `REDIS_URL` for managed Redis/Upstash in production.
- **Internal Service Calls:** If Express, `ai-service`, and `ml-service` are on separate hosts rather than loopback (`127.0.0.1`), enforce mTLS or private VPC TLS between them.

## 3. Authentication & Secret Management

- **Express Backend (`backend/config/validateEnv.js`):** Fails fast at startup in `NODE_ENV=production` if any required variable is missing (`NODE_ENV`, `APP_ENV`, `MONGODB_URI`, `REDIS_URL`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `AI_SERVICE_SECRET`, `ML_SERVICE_SECRET`, `PUBLIC_API_URL`, `FRONTEND_URL`).
- **AI Service:** Requires `X-AI-Service-Key` matching `AI_SERVICE_SECRET` via constant-time comparison (`secrets.compare_digest`), and fails closed with `503` in `production`/`staging` if `AI_SERVICE_SECRET` is empty.
- **ML Service:** Requires `X-ML-Service-Key` matching `ML_SERVICE_SECRET` via constant-time comparison (`hmac.compare_digest`), and fails closed with `503` in `production`/`staging` if `ML_SERVICE_SECRET` is empty.
- **Webhooks:**
  - Stripe (`/api/bookings/stripe-webhook`, `/api/payments/webhook`): verified via `stripe.webhooks.constructEvent` on raw `express.raw()` body.
  - Clerk (`/api/clerk`): verified via Svix `wh.verify()` before `WebhookLog` deduplication.
- **Secrets Storage:** Inject secrets via the platform secret manager (never commit `.env` files). Never log secret values.

## 4. Health Checks & Graceful Shutdown

- **Express Backend:**
  - Liveness: `GET /health` → `{ ok: true, status: "ok", service: "backend" }`
  - Graceful Shutdown (`backend/server.js` + `backend/utils/gracefulShutdown.js`): handles `SIGTERM` and `SIGINT`, stops accepting new HTTP connections, stops `bookingCleaner` and BullMQ `closeAllQueues()`, closes Mongoose and Redis connections, and enforces a bounded `SHUTDOWN_TIMEOUT_MS` (default `10000` ms).
- **AI Service:** `GET /health` → reports `status: "ok" | "degraded"`, `gemini_configured`, `model`, `backend_url`, `max_tool_calls`.
- **ML Service:** `GET /health` → reports `status: "ok"`, `service: "ml-service"`, `models`.
