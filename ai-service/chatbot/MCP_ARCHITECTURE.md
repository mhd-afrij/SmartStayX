# SmartStayX Hotel MCP Architecture

**SDK:** Official Python `mcp` SDK (`v1.28.1`, `FastMCP` + `mcp.client.stdio.stdio_client` + `ClientSession`)

## 1. Architecture Diagram

```text
  MCP Host / AI Agent
         │
         ▼
  SmartStayXMCPClient (mcp_client.py)
    ├── discover_tools() / get_tool_schema()
    ├── list_resources() / list_prompts()
    └── call_tool(name, args, timeout)
         │  (MCP JSON-RPC over stdio)
         ▼
  SmartStayX-Hotel-MCP Server (mcp_server.py)
    ├── Resources: smartstayx://hotel/facilities, smartstayx://hotel/policies
    ├── Prompts:   concierge_booking_prompt
    └── 11 Validated Tools
          ├── Hotel Tools (7): search_hotels, get_hotel_details, check_availability,
          │                    calculate_price, get_hotel_facilities, get_hotel_policies, get_hotel_types
          └── Booking Tools (4): get_booking_status, create_booking,
                                 get_guest_booking_history, create_service_request
         │  (HTTPS/HTTP + Bearer JWT + Idempotency-Key + Timeouts)
         ▼
  Express Backend APIs (backend/server.js)
    ├── GET  /api/hotels/search, /api/hotels/all, /api/hotels/:id
    ├── GET  /api/hotel-types
    ├── POST /api/bookings/check-availability, /api/bookings/calculate-price
    ├── POST /api/bookings/book (Clerk `protect` + Zod validation)
    ├── GET  /api/bookings/user (Clerk `protect`)
    └── POST /api/services/request (Clerk `protect`)
```

## 2. Booking Safety Flow (`create_booking`)

1. Reject immediately if `confirmed !== True` (`CONFIRMATION_REQUIRED`).
2. Reject immediately if `auth_token` is missing/invalid (`UNAUTHORIZED`).
3. Validate `room_id` (24-hex ObjectId), dates (`check_out_date > check_in_date`, not in past), `guests` (`1..20`), and `payment_method`.
4. Check `idempotency_key` cache and forward `Idempotency-Key` header to Express.
5. Recheck live availability via `POST /api/bookings/check-availability`.
6. Recalculate final price server-side via `POST /api/bookings/calculate-price`.
7. Create booking via Express `POST /api/bookings/book` with `Authorization: Bearer <token>` and return actual backend status.
