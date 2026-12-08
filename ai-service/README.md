# SmartStayX AI Service

A small FastAPI service that gives the existing SmartStayX chatbot a real AI brain.
It answers hotel questions with **LangChain** + **Google Gemini** and reads live data
from the existing Express API. It never touches MongoDB, Redis, Stripe or Clerk directly.

```
React ChatBot.jsx
      │  POST /api/chat/message  (Clerk JWT)
      ▼
Express  backend/controllers/chatController.js
      │  POST /api/v1/chat  (X-AI-Service-Key)
      ▼
FastAPI  (this folder)
      │
LangChain agent ──► Gemini API
      │
      └──► httpx ──► Express /api/hotels, /api/rooms,
                     /api/bookings/check-availability,
                     /api/bookings/calculate-price,
                     /api/itinerary/generate
```

If this service is down or unconfigured, Express falls back to its rule-based reply, so the
chatbot keeps working.

---

## 1. What is LangChain?

LangChain is a Python toolkit for talking to large language models (LLMs). Instead of
sending text to Gemini and hoping it behaves, you give the model:

- a **system prompt** (the rules it must follow),
- **tools** (Python functions it may call, e.g. "search hotels"),
- an **agent loop** that lets the model decide which tool to call, reads the result, and
  then writes the final answer.

In this project `create_agent(...)` in `app/agents/hotel_agent.py` builds that loop. It is
LangChain 1.x's supported agent API. Under the hood LangChain bundles a graph engine
(LangGraph); we do not import or configure LangGraph ourselves, and no other framework is used.

## 2. What is Gemini?

Gemini is Google's family of LLMs. You call it over HTTPS with an API key. The free tier is
enough for development but it has **rate limits and a daily quota**, and the limits change
over time — so this service never promises unlimited usage. The model name is configurable
because Google adds and retires models regularly.

## 3. How the SmartStayX AI architecture works

1. The guest types in the existing `ChatBot.jsx` drawer.
2. `ChatBot.jsx` posts `{ message, locale }` to `/api/chat/message` — it never sees a Gemini key.
3. `chatController.js` keeps its instant rule reply, then asks this service for a better one.
4. The agent may call up to **4 tools** (`MAX_TOOL_CALLS`). Tools are read-only HTTP calls to Express.
5. Express records the conversation in MongoDB and returns the same response shape it always
   has: `{ success, intent, reply, source, locale, quickActions, data: { stays, criteria } }`.

**Booking safety:** there is no booking or payment tool. The agent can quote a *verified*
price, but the guest must finish the existing Express checkout (Stripe) to be booked.

**Privacy:** only the guest's question, locale and the caller's own Clerk token are sent here.
The token is used once for the itinerary endpoint and is never logged or stored. Hotel records
are whitelisted before reaching Gemini; `owner` ids are stripped.

## 4. Getting a Gemini API key without enabling billing

1. Open <https://aistudio.google.com/apikey> and sign in with a Google account.
2. Click **Create API key** and pick (or create) a project.
3. Copy the key. You do **not** need to add a credit card for the free tier.
4. Paste it into `ai-service/.env` as `GEMINI_API_KEY`.

If Google ever asks you to enable billing for a specific model, choose a different model
instead of enabling billing, then run the model check in step 6.

## 5. Configure `.env`

```powershell
cd "D:\Afrij X\SmartStayX\ai-service"
Copy-Item .env.example .env
notepad .env
```

| Variable | Meaning |
|---|---|
| `GEMINI_API_KEY` | Your key. Server-side only. |
| `GEMINI_MODEL` | Default `gemini-3.5-flash`. Change it if your key rejects it. |
| `GEMINI_TEMPERATURE` | `0.3` keeps answers factual. Range 0–2. |
| `GEMINI_MAX_OUTPUT_TOKENS` | Answer length cap. |
| `BACKEND_API_URL` | Express base URL. **This repo runs on port 3000**, not 5000. |
| `AI_SERVICE_PORT` | Port for `run.ps1`. Default `8000`. |
| `AI_SERVICE_SECRET` | Shared secret. Must match `backend/.env`. |
| `REQUEST_TIMEOUT` | Seconds before an outbound call is abandoned. |
| `MAX_TOOL_CALLS` | Hard cap per chat turn (default 4). |

Then add the same secret to the Express side (do **not** overwrite the whole file):

```powershell
cd "D:\Afrij X\SmartStayX\backend"
Add-Content .env "`nAI_SERVICE_URL=http://127.0.0.1:8000"
Add-Content .env "AI_SERVICE_SECRET=dev-only-change-me"
```

and the same value in `ai-service/.env`:

```
AI_SERVICE_SECRET=dev-only-change-me
```

## 6. Install packages

The virtual environment already exists at `ai-service/venv`. To recreate it on another machine:

```powershell
cd "D:\Afrij X\SmartStayX\ai-service"
& "$env:LOCALAPPDATA\Programs\Python\Python313\python.exe" -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

Check that your key can actually use the configured model:

```powershell
.\venv\Scripts\python.exe scripts\check_gemini.py
```

It prints every model your key can reach. Copy a valid name into `GEMINI_MODEL`.

## 7. Start the service

```powershell
cd "D:\Afrij X\SmartStayX\ai-service"
.\run.ps1            # or: .\run.ps1 -Reload while editing
```

Equivalent raw command:

```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

If PowerShell blocks the script: `Unblock-File .\run.ps1`.

## 8. Test the health endpoint

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

Healthy output:

```json
{ "status": "ok", "gemini_configured": true, "model": "gemini-3.5-flash",
  "backend_url": "http://localhost:3000/api", "max_tool_calls": 4 }
```

`"status": "degraded"` means `GEMINI_API_KEY` or `GEMINI_MODEL` is missing — the service is
running but will refuse chat requests with a clear message.

## 9. Test the chatbot

Start all three in separate terminals (see section 10), sign in to the website, open the
concierge bubble and ask:

- "Do you have rooms in Colombo for 2026-12-10 to 2026-12-12?"
- "How much would the cheapest room in Kandy cost for two nights?"
- "What is the cancellation policy?"
- "Plan a 3 day trip to Galle." (needs sign-in, uses the existing trip planner)
- "வணக்கம், கோலம்போவில் அறைகள் உள்ளனவா?" (Tamil)

You can also call the service directly (bypassing Express):

```powershell
$body = @{ message = 'Do you have rooms in Colombo?'; locale = 'en' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/chat `
  -Headers @{ 'X-AI-Service-Key' = 'dev-only-change-me' } `
  -ContentType 'application/json' -Body $body
```

Response:

```json
{ "answer": "...", "conversation_id": null, "language": "en", "source": "ai",
  "stays": [], "suggested_actions": [] }
```

`stays` is intentionally empty: Express already builds the room cards from MongoDB with
date-aware availability, and duplicating that here risked showing a booked room. The field
exists so Express can take over later without an API change.

There is no `/chat/reset` endpoint: this service stores no conversation state. History lives
in Express.

## 10. Connect the existing Express backend

`backend/services/aiService.js` contains `askGeminiService()`. `chatController.js` calls it
first for natural-language and non-English questions, then falls back to OpenAI, then to the
rule reply. Nothing else in Express changed.

Required in `backend/.env`:

```
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_SECRET=dev-only-change-me
AI_SERVICE_TIMEOUT_MS=25000
```

Leave `AI_SERVICE_URL` empty to disable the Python service entirely.

Start everything (three terminals):

```powershell
# Terminal 1 - backend
cd "D:\Afrij X\SmartStayX\backend"; npm run server

# Terminal 2 - frontend
cd "D:\Afrij X\SmartStayX\frontend"; npm run dev

# Terminal 3 - AI service
cd "D:\Afrij X\SmartStayX\ai-service"; .\run.ps1
```

## 11. Common errors

| Symptom | Cause and fix |
|---|---|
| `python: not recognized` | Use the full path `C:\Users\Dell\AppData\Local\Programs\Python\Python313\python.exe`, or open a new terminal after the PATH change. |
| `401 Invalid AI service key` | `AI_SERVICE_SECRET` differs between `ai-service/.env` and `backend/.env`. Make them identical, restart both. |
| Chat says "not configured yet" | `GEMINI_API_KEY` is empty in `ai-service/.env`, or the service was started before you saved it. |
| Chat says "model is unavailable" | Run `scripts\check_gemini.py` and copy a listed model into `GEMINI_MODEL`. |
| Chat says "assistant is busy" | Free-tier rate limit or daily quota. Wait a minute, or check <https://aistudio.google.com>. |
| "I could not reach our hotel system" | `BACKEND_API_URL` is wrong (must be port 3000) or Express is not running. |
| Chatbot always shows "Live AI unavailable" | Open `http://127.0.0.1:8000/health`; if it fails, the Python service is not running. |
| `run.ps1 cannot be loaded` | `Unblock-File .\run.ps1`, or run the raw uvicorn command from section 7. |
| Answers ignore Gemini key changes | Restart the service; settings are cached at startup. |

## 12. Run the automated tests

```powershell
cd "D:\Afrij X\SmartStayX\ai-service"
.\venv\Scripts\python.exe -m pytest -q
```

No Gemini key, no network and no MongoDB are needed: the tests mock both the model and the
Express API (`httpx.MockTransport`).

Regression suites for the untouched apps:

```powershell
cd "D:\Afrij X\SmartStayX\backend";  npm test
cd "D:\Afrij X\SmartStayX\frontend"; npm test
```

## Project layout

```
ai-service/
├── app/
│   ├── main.py                  FastAPI app: /health, /api/v1/ping, /api/v1/chat
│   ├── config/settings.py       Typed env settings, validated at startup
│   ├── llm/gemini.py            ChatGoogleGenerativeAI factory
│   ├── agents/hotel_agent.py    System prompt + create_agent + tool-call cap
│   ├── tools/                   One file per read-only backend tool
│   ├── services/backend_client.py  httpx client for the Express API
│   ├── schemas/chat.py          Pydantic request/response models
│   └── utils/errors.py          Guest-safe error messages
├── scripts/check_gemini.py      Lists models your key can use
├── tests/                       Pytest suite (fully mocked)
├── run.ps1                      Start script
├── requirements.txt
└── .env.example
```
