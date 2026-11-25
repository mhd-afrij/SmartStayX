# SmartStayX — Production Deployment & Operations Guide

**Scope:** Step-by-Step Production Deployment for Node.js Backend & Vite Frontend  
**Recommended Platforms:** Vercel / Netlify / Render / AWS ECS / Railway

---

## 1. System Requirements & Environment Variables

### Backend (`backend/.env`)
```bash
PORT=3000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/smartstayx?retryWrites=true&w=majority
CLERK_SECRET_KEY=sk_test_...
CLERK_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
CLOUDINARY_CLOUD_NAME=smartstayx
CLOUDINARY_API_KEY=1234567890
CLOUDINARY_API_SECRET=abcdef...
REDIS_URL=redis://default:<password>@<host>:6379
GOOGLE_API_KEY=AIzaSy...
OPENAI_API_KEY=sk-proj-...
FRONTEND_URL=https://smartstayx.com
```

### Frontend (`frontend/.env`)
```bash
VITE_BACKEND_URL=https://api.smartstayx.com
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_DEFAULT_LANGUAGE=en
VITE_DEFAULT_CURRENCY=USD
VITE_PLATFORM_EMAIL=concierge@smartstayx.com
VITE_SUPPORT_EMAIL=support@smartstayx.com
```

---

## 2. Build & Startup Commands

### Backend
```bash
cd Server
npm install --production
npm run start
```

### Frontend
```bash
cd client
npm install
npm run build
# Output artifact: frontend/dist
```

---

## 3. Stripe Webhook Configuration
- Register webhook endpoint in Stripe Dashboard: `https://api.smartstayx.com/api/bookings/stripe-webhook`
- Enabled events:
  - `checkout.session.completed`
  - `payment_intent.succeeded`
  - `charge.refunded`
- Copy Signing Secret into `STRIPE_WEBHOOK_SECRET`.

---

## 4. Redis Distributed Lock Configuration
- Ensure Redis 6.2+ instance is provisioned (e.g. Upstash or AWS ElastiCache).
- If `REDIS_URL` is omitted, the application falls back safely to in-memory locking for development and staging environments.
