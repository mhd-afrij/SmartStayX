# SmartStayX – Production Deployment Guide

## 1. Service Architecture

| Service | Tech Stack | Default Port | Health / Docs |
| :--- | :--- | :--- | :--- |
| `frontend/` | React 19 + Vite + Tailwind + Zustand + TanStack Query | `5173` | `/` |
| `backend/` | Node.js + Express 5 + Mongoose 9 + Socket.IO + BullMQ | `3000` | `/api/docs`, `/api/openapi.json` |
| `ai-service/` | Python + FastAPI + LangChain (Chatbot) | `8000` | `/health` |
| `ai-trip-planner/` | Python + FastAPI + LangChain (Trip Planner) | `8001` | `/health` |
| `ml-service/` | Python + Flask (Dynamic Pricing & Recommendations) | `5001` | `/health` |

## 2. Required Environment Variables

### Backend (`backend/.env`)
- `MONGODB_URI` (MongoDB Atlas / replica set URI for transactions)
- `REDIS_URL` (Redis connection string for BullMQ queues & caching)
- `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `FRONTEND_URL`, `AI_SERVICE_URL`, `AI_TRIP_PLANNER_URL`, `ML_SERVICE_URL`

### Frontend (`frontend/.env`)
- `VITE_CLERK_PUBLISHABLE_KEY`
- `VITE_BACKEND_URL`

### AI & ML Services
- `ai-service/.env`: `OPENAI_API_KEY` or `OPENROUTER_API_KEY` or `GEMINI_API_KEY`, `BACKEND_API_URL`
- `ai-trip-planner/.env`: `OPENAI_API_KEY` or `OPENROUTER_API_KEY`

## 3. Startup Commands
```bash
# Backend
cd backend && npm start

# Frontend
cd frontend && npm run build && npm run preview

# AI Chatbot (port 8000)
cd ai-service && uvicorn app.main:app --host 0.0.0.0 --port 8000

# AI Trip Planner (port 8001)
cd ai-trip-planner && uvicorn app.main:app --host 0.0.0.0 --port 8001

# Flask ML Service (port 5001)
cd ml-service && python app.py
```
