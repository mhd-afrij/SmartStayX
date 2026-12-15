# SmartStayX Chatbot — API, Installation & User Manual

## 1. Installation Guide

### Prerequisites
- Node.js 18+ & npm
- Python 3.11+ (verified on Python 3.13.15)
- MongoDB Atlas or local MongoDB instance
- Clerk account + LLM API key (Groq, Gemini, or local Ollama)

### Setup Steps
1. **Backend (`backend/`):**
   ```bash
   cd backend
   npm install
   cp .env.example .env   # fill MONGODB_URI, CLERK_SECRET_KEY, CLERK_PUBLISHABLE_KEY
   npm start
   ```
2. **Python Chatbot & MCP Server (`hotel-chatbot/`):**
   ```bash
   cd hotel-chatbot
   pip install -r requirements.txt
   cp .env.example .env   # fill LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, MONGODB_URI
   python app.py
   ```
3. **Frontend (`frontend/`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 2. HTTP API Documentation (`hotel-chatbot/app.py`)

| Method & Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- |
| `GET /health` | Public | — | `200 { "ok": true }` |
| `POST /chat` | Optional Bearer JWT | `{ "session_id": "...", "message": "...", "language": "en" }` | `200 { "reply": "...", "session_id": "..." }` (`400`, `401`, `403`, `410`, `429`, `503`) |
| `GET /chat/history` | Optional Bearer JWT | Query: `session_id`, `limit=30`, `skip=0` | `200 { "session_id": "...", "messages": [...] }` |

## 3. MCP Server Tools (`hotel-chatbot/mcp_server.py`, 13 Tools)
- **Hotel Tools:** `search_hotels`, `get_hotel_details`, `check_availability`, `calculate_price`, `get_hotel_facilities`, `get_hotel_policies`, `get_hotel_types`
- **Booking Tools (Auth + Express):** `get_booking_status`, `create_booking` (requires `confirmed=True`), `get_guest_booking_history`, `create_service_request`
- **Travel & Location Tools:** `plan_trip` (returns clearly labeled estimated costs), `search_hotels_by_location` (privacy-rounded coordinates)

## 4. User Manual (Guest Guide)
1. Click the **AI Concierge** button at the bottom-right of SmartStayX.
2. Select **EN** or **TA** in the language dropdown.
3. Type a message, click the **Microphone** button to speak, or click the **Location Pin** button to search near your rounded area.
4. Click the **Speaker** icon on any concierge reply to hear it read aloud.
5. Before confirming any booking, review the summary and reply **Yes / Confirm** only when ready.
