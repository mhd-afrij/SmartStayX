# SmartStayX Hotel MCP Architecture

**SDK:** Official Python `mcp` SDK (`2.3.0`, `MCPServer` + `stdio_client` + `streamable_http_client` + `ClientSession`)

## 1. Modular Package Structure

```text
ai-service/chatbot/
├── services/
│   └── backend_client.py           # Express HTTP client (timeouts, HTTP 200 {success:false} mapping)
├── smartstayx_mcp/
│   ├── server.py                   # MCPServer entrypoint (STDIO + authenticated Streamable HTTP)
│   ├── client.py                   # SmartStayXMCPClient (STDIO + Streamable HTTP, discovery, validation)
│   ├── registry.py                 # Central ToolSpec / ResourceSpec / PromptSpec registry
│   ├── schemas/conversion.py       # OpenAI/OpenRouter tool schema conversion & argument validation
│   ├── security/
│   │   ├── auth.py                 # Request-scoped AuthContext, Clerk JWT verify, RBAC, hotel/booking ownership
│   │   ├── confirmation.py         # Single-use server-side booking confirmation_token manager
│   │   ├── idempotency.py          # User- & action-scoped MongoDB/in-memory idempotency store
│   │   ├── rate_limit.py           # Sliding-window per-identity read/write rate limiter
│   │   ├── audit.py                # Redacted MCP audit log (MongoDB + logger)
│   │   └── validation.py           # ObjectId, ISO date, guest count, payment method, serviceType validators
│   ├── tools/
│   │   ├── hotel_discovery.py      # 5 tools
│   │   ├── room_discovery.py       # 5 tools
│   │   ├── booking.py              # 7 tools (includes prepare_booking_confirmation)
│   │   ├── guest_services.py       # 5 tools
│   │   ├── trip_planning.py        # 4 tools
│   │   └── guest_profile.py        # 5 tools
│   ├── resources/__init__.py       # 5 MCP resources
│   └── prompts/__init__.py         # 6 MCP prompts
├── mcp_server.py                   # Backward-compatible entrypoint & shim
├── mcp_client.py                   # Backward-compatible client shim
└── agent.py                        # AI concierge orchestrator (in-process or live MCP transport)
```

> Note: The package is named `smartstayx_mcp/` so it never shadows the installed `mcp` SDK in `site-packages`.

## 2. Registered MCP Tools (31 Total)

1. **Hotel Discovery (5):** `search_hotels`, `search_hotels_by_location`, `get_hotel_details`, `get_hotel_types`, `get_hotel_facilities`
2. **Room Discovery (5):** `search_rooms`, `get_room_details`, `check_availability`, `calculate_price`, `compare_rooms`
3. **Booking Management (7):** `get_booking_status`, `get_booking_details`, `get_guest_booking_history`, `prepare_booking_confirmation`, `create_booking`, `cancel_booking`, `modify_booking`
4. **Guest Services (5):** `get_hotel_services`, `create_service_request`, `get_service_request_status`, `cancel_service_request`, `get_hotel_policies`
5. **Trip Planning (4):** `plan_trip`, `search_nearby_places`, `get_local_recommendations`, `get_travel_information`
6. **Guest Profile & Support (5):** `get_guest_profile`, `get_guest_preferences`, `update_guest_preferences`, `create_support_request`, `get_support_request_status`

## 3. Registered Resources (5) & Prompts (6)

- **Resources:** `smartstayx://hotel/facilities`, `smartstayx://hotel/policies`, `smartstayx://booking/guidelines`, `smartstayx://rooms/types`, `smartstayx://concierge/guidelines`
- **Prompts:** `concierge_welcome_prompt`, `hotel_discovery_prompt`, `concierge_booking_prompt`, `booking_modification_prompt`, `trip_planning_prompt`, `guest_support_prompt`

## 4. Booking Safety Flow (`prepare_booking_confirmation` -> `create_booking`)

1. Verify live availability (`check_availability`) and server-side pricing (`calculate_price`).
2. Present exact stay details to the guest and obtain explicit confirmation.
3. Call `prepare_booking_confirmation` to issue a single-use, user- and parameter-bound `confirmation_token` (TTL 600s).
4. Call `create_booking` with `confirmed=True`, `confirmation_token`, and `idempotency_key`.
5. `create_booking` rejects `confirmed=True` alone, rechecks availability and pricing, consumes `confirmation_token`, forwards `Authorization: Bearer <token>` and `Idempotency-Key` to Express `POST /api/bookings/book`, and persists idempotency.

## 5. Deployment & Testing

- **Local STDIO:** `python mcp_server.py` (or `MCP_IN_PROCESS=false MCP_TRANSPORT=stdio`)
- **Remote Streamable HTTP:** Set `MCP_TRANSPORT=streamable-http`, `MCP_HTTP_HOST`, `MCP_HTTP_PORT`, and a strong `MCP_HTTP_AUTH_TOKEN`, then run `python mcp_server.py`.
- **Run Tests:**
  ```bash
  cd ai-service/chatbot
  ..\venv\Scripts\python.exe -m unittest discover -s tests -v
  ```
