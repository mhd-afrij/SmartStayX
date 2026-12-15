# SmartStayX — 50 Technical Viva Questions & Answers

### MCP Architecture (Q1–Q10)
1. **What is Model Context Protocol (MCP)?** An open protocol standardizing how AI applications discover and invoke external tools, resources, and prompts over `stdio` or HTTP.
2. **Why use MCP instead of direct Python function calls?** It decouples tool definitions (`mcp_server.py`) from the LLM loop (`agent.py`) and enforces JSON schemas at the protocol boundary.
3. **Which MCP transport does SmartStayX use?** `stdio` (`mcp.client.stdio.stdio_client`), launching `mcp_server.py` as a local subprocess.
4. **Difference between MCP Tools, Resources, and Prompts?** Tools execute actions (`search_hotels`), Resources expose read-only context (`smartstayx://hotel/facilities`), and Prompts provide reusable templates (`concierge_booking_prompt`).
5. **How does tool discovery work?** `SmartStayXMCPClient.discover_tools()` calls `session.list_tools()` and converts `inputSchema` for the LLM.
6. **How many MCP tools are exposed?** 13 tools (7 hotel, 4 booking, 1 trip planner, 1 location search).
7. **Why does `mcp_server.py` call Express instead of writing to MongoDB directly for bookings?** To reuse Express Zod validation, Clerk `protect` middleware, and avoid duplicating booking logic.
8. **What happens if `mcp_server.py` crashes or is missing?** `SmartStayXMCPClient` raises `MCPServerUnavailableError`, and `agent.py` falls back safely for read-only tools without retrying `create_booking`.
9. **How are tool timeouts handled?** `asyncio.wait_for(..., timeout=15.0)` in `mcp_client.py` and `EXPRESS_API_TIMEOUT=10s` in `mcp_server.py`.
10. **Are shell or raw DB tools exposed via MCP?** No; only the 13 domain-specific tools are exposed.

### RAG Knowledge Base (Q11–Q18)
11. **Why use RAG for hotel policies?** To ground answers in verified hotel documents with source citations instead of letting the LLM hallucinate rules.
12. **How is text chunked?** `chunk_text()` splits cleaned text into ~350-character overlapping chunks (50-char overlap) at word boundaries.
13. **How are embeddings generated?** Deterministic 64-dim L2-normalized feature-hashing (`blake2b`) over tokens and character trigrams in `rag_pipeline.py`.
14. **Why use hybrid scoring?** Combining cosine similarity (0.65) and lexical overlap (0.35) improves exact keyword + Tamil/English matching.
15. **How is wrong-hotel data leakage prevented?** `retrieve_knowledge()` filters MongoDB by `hotel_id: {"$in": [hotel_id, "global"]}`.
16. **How are outdated policies handled?** Inactive documents (`is_active: False`) are excluded, and `ingest_document()` deletes old chunks for the same `doc_id` before re-inserting.
17. **What metrics were measured?** `Recall@3 = 1.000`, `Precision@3 = 0.375`, and `0.802 ms` average retrieval latency on the 4-query test benchmark.
18. **Why didn't you enable MongoDB Atlas `$vectorSearch` yet?** Because Atlas Vector Search requires a provisioned Atlas Vector Index; our MongoDB + Python baseline runs everywhere first.

### LLM & Agent Orchestration (Q19–Q26)
19. **Was the configured AI model changed?** No; `agent.py` preserves `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` from `.env`.
20. **How does multi-turn memory work?** `restore_conversation()` loads the last `MAX_HISTORY` (30) turns from MongoDB and trims orphan `tool` messages.
21. **How are LLM 503/504 errors handled?** `call_llm()` retries up to `MAX_LLM_RETRIES = 2` with exponential backoff and returns a friendly concierge message if exhausted.
22. **Why not retry `create_booking` automatically on failure?** Because `create_booking` is non-idempotent; blind retries could confuse guests or risk duplicate actions.
23. **How are the 10 intents handled?** Guided via `system_prompt()` and tool descriptions so the LLM selects the matching MCP tool.
24. **How does the agent handle Tamil and Tanglish?** `detect_language()` detects `ta`, `ta-en`, or `en` and injects `language_instruction()` into the system prompt.
25. **How are hotel names preserved in Tamil replies?** The language instruction explicitly tells the LLM to keep official hotel names and addresses in original spelling.
26. **How does `plan_trip` handle uncertain costs?** It returns `is_estimated: True` with an explicit label to confirm live rates via `calculate_price`.

### Database Design (Q27–Q34)
27. **Why use `SmartStayX_Chatbot` alongside `SmartStayX`?** Separates chatbot logs/sessions/analytics from core business collections while sharing one `MongoClient`.
28. **How do you prevent duplicate MongoDB connections?** `db.py` caches a single `_client` singleton used by both `get_db()` and `get_chatbot_db()`.
29. **Name the collections in `SmartStayX_Chatbot`.** `chatbot_sessions`, `chatbot_messages`, `chatbot_faqs`, `chatbot_recommendations`, `chatbot_knowledge`, `chatbot_analytics`, `chatbot_knowledge_chunks`.
30. **How does session expiration work?** `expires_at` is checked on every read (`SessionExpiredError`) and optionally auto-purged via MongoDB TTL index (`expireAfterSeconds=0`).
31. **How is pagination implemented for chat history?** `get_history()` uses `.sort("timestamp", 1).skip(skip).limit(limit)` with `limit` clamped to `1..100`.
32. **How are anonymous sessions supported?** `user_id=None` and `is_anonymous=True` in `chatbot_sessions`.
33. **How is `chatbot_analytics` kept privacy-safe?** `log_analytics_event()` stores event types and counts only—never raw message text or credentials.
34. **What happens if MongoDB is unreachable?** `db.py` and `chat_store.py` raise `DatabaseError`, and Flask returns `503 Service Unavailable` without leaking `MONGODB_URI`.

### Security Decisions (Q35–Q42)
35. **How is Clerk authentication verified in `hotel-chatbot`?** `auth.py` forwards the `Authorization: Bearer <token>` header to Express `/api/user` (`@clerk/express`).
36. **Why block `X-User-Id` header spoofing?** A client could forge `X-User-Id` to read another user's chat history; `auth.py` ignores unverified headers in production.
37. **How does the LLM avoid leaking user JWTs?** `_mcp_schema_to_llm_tool()` strips `auth_token` from LLM schemas; `agent.py` injects it server-side.
38. **How is cross-user session access prevented?** `_assert_session_ownership()` verifies `session["user_id"] == caller_user_id` and raises `PermissionError` (`403`) on mismatch.
39. **How is metadata sanitized?** `sanitize_metadata()` strips keys like `api_key`, `password`, `token`, `secret`, and `authorization`.
40. **How is CORS secured?** `app.py` checks `Origin` against `ALLOWED_ORIGINS` and defaults to `http://localhost:5173` in production instead of `*`.
41. **How is booking safety enforced?** `create_booking` requires `confirmed=True`, valid `auth_token`, availability recheck, price recalculation, and `Idempotency-Key`.
42. **How is customer geolocation privacy protected?** `round_coordinates()` rounds latitude/longitude to 2 decimal places (~1.1 km) before searching.

### Research Methodology, Testing & Limitations (Q43–Q50)
43. **What testing frameworks were used?** Python `unittest` (35 tests), Node `node --test` (98 tests), and React `vitest` (6 tests).
44. **What is the difference between unit tests and live `stdio` MCP tests?** Unit tests mock HTTP/DB; `test_live_stdio_discovery_resources_prompts_and_invocation` runs a real MCP subprocess.
45. **How was concurrency tested?** `ThreadPoolExecutor` ran 10 parallel user sessions and verified zero cross-user data leakage.
46. **What is a limitation of browser Web Speech API?** Support varies by browser, and Tamil TTS requires OS-installed Tamil voices.
47. **What is a limitation of in-process rate limiting?** `HITS` in `app.py` is per-process; scaling to multiple workers requires Redis.
48. **What is a limitation of hashing embeddings?** They do not capture deep semantic synonyms (e.g., "affordable" vs "cheap") as well as neural embeddings.
49. **How do you distinguish live data from static data?** Availability and prices always come from Express via MCP tools; policies/guides come from RAG.
50. **What is the next step for production?** Run live E2E smoke tests with Atlas + Clerk + LLM keys, enable Redis for multi-worker rate limiting, and configure Atlas Vector Search.
