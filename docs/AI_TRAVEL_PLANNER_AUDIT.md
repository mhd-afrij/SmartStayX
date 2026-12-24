# SmartStayX — AI Travel Itinerary Planner Audit

## 1. Audited Architecture
- **Frontend (`frontend/src/`):** React 19, Vite, Tailwind CSS, HeroUI, Clerk (`@clerk/clerk-react`), Axios, `leaflet` (`^1.9.4`) already installed and used in `NormalMap.jsx`.
  - `pages/TripPlanner.jsx` (560 lines): 3-step basic UI (`DestinationsGrid.jsx`, `HotelPicker.jsx`, `ItineraryTimeline.jsx`).
  - `test/pages/TripPlanner.test.jsx`: 2 passing Vitest tests verifying `POST /api/itinerary/generate` and error surfacing (`Destination data is unavailable`).
- **Backend (`backend/`):** Express.js + Mongoose + Clerk `protect` middleware + Swagger (`config/swagger.js`).
  - Existing models: `TripItinerary.js`, `Destination.js`, `Booking.js`, `Hotel.js`.
  - Existing travel routes: `routes/itineraryRoutes.js` (`/api/itinerary/*`), `routes/placesRoutes.js` (`/api/places/*`), `routes/destinationRoutes.js` (`/api/destinations/*`).
  - Existing planner helpers: `services/itineraryPlanner.js` (Haversine proximity ordering, `toStoredItem`), `controllers/placesController.js` (Google Places proxy + safe fallback), `services/aiService.js` (`askItineraryNotes`, `askGeminiService`).
- **AI Service (`ai-service/app/`):** Centralized FastAPI + LangChain service on port `8000` (`app/main.py`, `app/agents/`, `app/skills/`, `app/tools/`, `app/services/backend_client.py`, `app/services/rag.py`, `app/services/chat_store.py`).
- **Auxiliary Services:** `ai-trip-planner/` and `ml-service/` exist as standalone services; no second AI backend will be introduced.

## 2. Reusable Components & Services
- `backend/services/itineraryPlanner.js` (`orderByProximity`, `toStoredItem`, `summarizeDays`)
- `backend/controllers/placesController.js` (`fetchPlaces`)
- `backend/middleware/authMiddleware.js` (`protect`)
- `ai-service/app/llm/gemini.py` (`build_chat_model`, `ask_gemini` retry/backoff)
- `ai-service/app/main.py` (`require_service_key`, `AppError` handler)
- `frontend/src/components/tripPlanner/HotelPicker.jsx`, `ItineraryTimeline.jsx`
- `leaflet` (`^1.9.4`) for interactive travel map

## 3. Identified Gaps
1. **Database:** Missing `Attraction`, `TravelConversation`, and `SavedPlace` models; `TripItinerary` lacks structured `budget`, `preferences`, `travelers`, `hotelBookingId`, `startDate`/`endDate`, and activity-level `estimatedCost`, `transportMode`, `travelDistanceKm`, `travelDurationMinutes`, `openingHours`, `verificationStatus`, `order`.
2. **FastAPI AI Engine:** Missing `/ai/travel/*` endpoints (structured itinerary generation, schedule/route validation, optimization, attraction recommendations, and itinerary-mutating travel assistant).
3. **Express API:** Missing `/api/travel/*` CRUD, activity add/edit/delete, destination/attraction/route endpoints, hotel booking origin integration, and assistant endpoint.
4. **Frontend UX:** `TripPlanner.jsx` lacks a Travel Dashboard, 5-step wizard (destination, travel details/booking link, skippable preferences, LKR/multi-currency budget, travel style), interactive Leaflet map with routes, budget calculator, and live AI Travel Assistant panel.

## 4. Security & Integrity Requirements
- Every `/api/travel/*` route requires Clerk `protect` and filters queries by `user: req.user._id`.
- `hotelBookingId` must be verified as owned by `req.user._id` before reading hotel coordinates/dates.
- LLM outputs never fabricate coordinates, opening hours, or prices; unverified items are labeled `estimated` / `unknown`, and AI never auto-confirms hotel bookings or payments.
