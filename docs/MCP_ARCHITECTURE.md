# SmartStayX MCP Architecture & Security Guide

## 1. Overview

SmartStayX centralizes all AI hotel tools in [`ai-service/app/tools/`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/tools/__init__.py) (`HOTEL_TOOLS`) so there is no duplicate HTTP client or business logic:

- **Web Chatbot (`FastAPI`):** [`ai-service/app/agents/hotel_agent.py`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/agents/hotel_agent.py) passes `HOTEL_TOOLS` directly in-process to LangChain `create_agent(...)`.
- **External MCP Clients (`STDIO` / `MCPServer`):** [`ai-service/app/mcp/server.py`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/mcp/server.py) wraps the exact same `HOTEL_TOOLS` using `mcp.server.mcpserver.MCPServer("SmartStayX-AI")` (`mcp` SDK `2.3.0`).
- **Source of Truth (`Express`):** All hotel, room, availability, pricing, itinerary, booking, and service operations delegate to the Express API via [`BackendClient`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/services/backend_client.py). The MCP server never accesses MongoDB, Redis, or Stripe directly.

## 2. Tool Classification: Public vs. Guest-Authenticated

### Public & Knowledge Tools (6 tools — No Guest Token Required)

| Tool | Backend Endpoint / Source | Purpose |
| :--- | :--- | :--- |
| `search_hotels` | `GET /api/hotels/search`, `GET /api/rooms` | Search hotels and bookable rooms by city, name, type, or max price. |
| `get_hotel_details` | `GET /api/hotels/:id` | Public hotel profile (strips internal `owner` and `contact` fields). |
| `check_room_availability` | `POST /api/bookings/check-availability` | Real-time room availability for ISO date ranges (`check_out > check_in`). |
| `calculate_booking_price` | `POST /api/bookings/calculate-price` | Verified dynamic total stay price from Express. |
| `get_hotel_policies` | `GET /api/hotels/:id` | Official check-in/out times and cancellation rules. |
| `search_hotel_knowledge` | `app.services.rag` | Hotel-scoped RAG search (`global` + optional `hotel_id`). |

### Guest-Authenticated Tools (4 tools — Clerk JWT Required)

| Tool | Backend Endpoint | Authorization & Ownership |
| :--- | :--- | :--- |
| `generate_trip_plan` | `POST /api/itinerary/generate` | Requires signed-in guest Clerk JWT (`auth_token`). |
| `get_guest_bookings` | `GET /api/bookings/user` | Lists only bookings belonging to the authenticated Clerk user. |
| `get_booking_status` | `GET /api/bookings/:id` | Express verifies booking ownership against the forwarded Clerk JWT. |
| `request_hotel_service` | `POST /api/services` | Submits validated service requests (`housekeeping`, `room_service`, `maintenance`, `airport_transfer`, `concierge`) for the guest's booking. |

> **Booking Safety:** No tool creates bookings or processes payments. Guests must complete checkout through the existing Express + Stripe flow.

## 3. Authentication & Cross-User Isolation

1. **No Token Parameters in Tool Schemas:** None of the 10 tools expose `auth_token` or `token` in their JSON `inputSchema`. The LLM can never supply, inspect, or forge credentials.
2. **Task-Local `ContextVar`:** [`ai-service/app/tools/context.py`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/tools/context.py) stores `auth_token` in a Python `contextvars.ContextVar` (never a global mutable variable).
3. **Per-Call Wrapper in `MCPServer`:** `_wrap_tool_with_auth_scope()` in [`server.py`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/mcp/server.py) resolves the token per invocation and always calls `auth_token.reset(handle)` in `finally:`:
   - **FastAPI `/api/v1/chat`:** `run_agent()` binds `request.auth_token` for that turn only.
   - **HTTP-backed MCP transports:** `_extract_bearer_token()` reads `Authorization: Bearer <jwt>` from the incoming request context.
   - **Local STDIO MCP sessions:** Falls back to `os.environ.get("SMARTSTAYX_GUEST_TOKEN")` scoped to that single-user OS subprocess.
4. **Input & Error Hygiene:** `BackendClient._safe_id()` enforces `^[A-Za-z0-9_-]{1,64}$` on hotel, room, offer, and booking IDs. All tool errors return structured `{"ok": false, "error": "..."}` JSON without stack traces or credentials.

## 4. STDIO Protocol Cleanliness & Running Locally

- `configure_stdio_logging()` in [`server.py`](file:///d:/Afrij%20X/SmartStayX/ai-service/app/mcp/server.py) removes any `sys.stdout` stream handlers and routes all Python logging to `sys.stderr`, keeping `stdout` strictly reserved for MCP JSON-RPC 2.0 frames.
- `MCPServer("SmartStayX-AI", log_level="WARNING")` prevents noisy startup banners on STDIO.

Start the STDIO MCP server locally:

```powershell
cd "d:\Afrij X\SmartStayX\ai-service"
.\venv\Scripts\python.exe -m app.mcp
```

Run the full MCP & AI service test suite:

```powershell
cd "d:\Afrij X\SmartStayX\ai-service"
.\venv\Scripts\python.exe -m pytest tests -v
```
