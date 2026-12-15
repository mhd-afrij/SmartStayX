# SmartStayX — Research Evaluation & Test Report

## 1. Comparative Architecture Evaluation

| Dimension | A. Traditional Chatbot (Baseline) | B. MCP-Enabled AI Agent | C. MCP + RAG + Persistent Memory (Implemented) |
| :--- | :--- | :--- | :--- |
| **Tool Discovery & Invocation** | Hardcoded Python functions (`tools.py`) | Dynamic `stdio` discovery via FastMCP (`mcp_server.py`, 13 tools) | Dynamic MCP discovery + server-side `auth_token` injection |
| **Booking Safety** | Direct DB insert without Express rules | Proxies to Express `/api/bookings/book` with `confirmed=True`, recheck & `Idempotency-Key` | Same MCP safety + non-idempotent retry guard in `agent.py` |
| **Policy Groundedness** | Static `hotel_data.py` dictionary | Static dictionary + MCP `get_hotel_policies` | Hybrid RAG (`chatbot_knowledge_chunks`) with `hotel_id` isolation & source citations |
| **Context Retention** | Volatile RAM `SESSIONS = {}` (lost on restart) | Volatile RAM unless persisted | Persistent MongoDB `chatbot_sessions` + `chatbot_messages` with TTL & ownership checks |
| **Multilingual & Voice** | Basic prompt instruction | Basic prompt instruction | `detect_language` (EN / TA / Tanglish) + Web Speech STT/TTS + rounded geolocation |

## 2. Observed Experimental & Automated Test Results

All tests below were executed directly after the final Phase 7 code edits:

| Test Suite | Command | Scope | Result |
| :--- | :--- | :--- | :--- |
| **Python Chatbot, MCP, RAG, Voice & Security** | `cd hotel-chatbot; python -m unittest discover -s tests -v` | 6 test modules (`test_chatbot_db`, `test_mcp_integration`, `test_agent_orchestrator`, `test_rag_pipeline`, `test_voice_multilingual`, `test_security_and_performance`) | **35/35 passed** (`28.945s`) |
| **Express Backend** | `cd backend; npm test` | Auth, Clerk webhooks, role migration, validators, booking logic | **98/98 passed** (`4.15s`) |
| **React ChatBot UI** | `cd frontend; npx vitest run src/test/components/ChatBot.test.jsx` | Message flow, fallback, ARIA drawer, mic denial, unsupported browser | **6/6 passed** (`5.34s`) |

## 3. RAG & Concurrency Benchmark Results
- **RAG Dataset (4 queries: EN + TA + hotel-specific `hotel_colombo`, `hotel_galle`, `global` at `K=3`, `min_score=0.15`, in-memory `FakeClient`):**
  - **Recall@3:** `1.000`
  - **Precision@3:** `0.375`
  - **Average Retrieval Latency:** `0.802 ms`
- **Concurrent Sessions (`test_concurrent_sessions_isolation_and_latency`):**
  - **10 parallel threads** (`ThreadPoolExecutor`): all 10 completed in `< 500 ms` per turn with **0** cross-user leakage (`PermissionError` enforced for cross-user reads).

## 4. Methodology Notes & Honesty Statement
- Unit and integration tests use mocked HTTP responses (`unittest.mock.patch`) and an in-memory MongoDB double (`FakeClient`) so no real payments or live LLM quotas are consumed during CI/testing.
- Live `stdio` MCP protocol tests (`test_live_stdio_discovery_resources_prompts_and_invocation`) launch a real `mcp_server.py` subprocess and exchange genuine MCP JSON-RPC `ListToolsRequest`, `ListResourcesRequest`, `ListPromptsRequest`, and `CallToolRequest` messages.
