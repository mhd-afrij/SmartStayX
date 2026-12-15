# SmartStayX: An MCP-Enabled Intelligent Multi-Hotel Booking and Travel Assistant Using Conversational AI and Retrieval-Augmented Generation

**Academic Final Year Project Report**

---

## 1. Abstract
SmartStayX is a multi-hotel booking and travel assistance platform built on React + Vite, Node.js + Express, MongoDB, Clerk authentication, and a Python-based conversational AI concierge. Traditional hotel chatbots often suffer from stateless memory, hardcoded knowledge, and tight coupling between LLM prompts and backend business logic. This project addresses those limitations by implementing: (1) a dedicated `SmartStayX_Chatbot` MongoDB database for persistent, user-isolated conversation sessions, messages, knowledge, and analytics alongside the existing `SmartStayX` domain database; (2) a Model Context Protocol (MCP) server (`mcp_server.py`) and `stdio` client (`mcp_client.py`) using the official Python `mcp` SDK (`v1.28.1`) exposing 13 validated hotel, trip-planning, location, and booking tools backed by Express APIs; (3) a Retrieval-Augmented Generation (RAG) pipeline (`rag_pipeline.py`) with hotel-specific metadata isolation and deterministic hybrid scoring; and (4) bilingual English, Tamil, and Tamil-English (Tanglish) voice-enabled interaction (`ChatBot.jsx`, `voice_multilingual.py`). Automated verification across mocked and local test suites achieved 35/35 passing Python tests, 98/98 passing Express backend tests, and 6/6 passing React ChatBot tests.

## 2. Introduction
Online hospitality platforms require guests to navigate multiple search filters, room availability calendars, dynamic pricing rules, and property-specific policies. Conversational AI can unify these workflows into a natural dialogue, provided the assistant is grounded in live database state and enforces strict booking safety. SmartStayX extends an existing full-stack MERN + Clerk hotel platform with an MCP-enabled Python AI agent that separates conversational reasoning from transactional Express APIs.

## 3. Background
- **Core Platform (`backend/`, `frontend/`):** Manages hotels, `HotelType` classifications, rooms, dynamic pricing, Stripe/Pay-At-Hotel bookings, and Clerk-authenticated user roles.
- **Chatbot Subsystem (`hotel-chatbot/`):** Previously operated as a Flask service with in-memory `SESSIONS = {}` storage, static `hotel_data.py` knowledge, and direct Python function calls without protocol standardization or server-side JWT verification.

## 4. Problem Statement
1. **Volatile Context:** In-memory session storage resets on server restarts and prevents multi-turn conversation restoration.
2. **Hardcoded Knowledge:** Static policy/recommendation dictionaries cannot be updated dynamically or isolated per hotel.
3. **Unstandardized Tooling & Booking Risk:** Direct function coupling lacks standard tool discovery and risks unconfirmed or duplicate bookings if an LLM hallucinates parameters.
4. **Security & Spoofing Risks:** Unverified client headers (`X-User-Id`) and wildcard CORS (`*`) expose cross-user session data in production.
5. **Accessibility Gaps:** Monolingual text-only chat excludes Tamil-speaking and voice-first travelers.

## 5. Research Motivation
Combining **MCP** (standardized tool discovery and execution), **RAG** (evidence-grounded policy answers with source citations), and **persistent MongoDB memory** enables a modular, auditable, and safer hospitality assistant suitable for real-world multi-hotel deployments.

## 6. Aim and Objectives
- **Aim:** Design, implement, and evaluate an MCP-enabled, RAG-grounded, multilingual voice-capable hotel booking assistant integrated into SmartStayX without duplicating core domain data.
- **Objectives:**
  1. Implement persistent MongoDB session/message storage (`SmartStayX_Chatbot`) with strict user isolation and configurable TTL retention.
  2. Expose hotel discovery, availability, pricing, trip planning, location search, and booking workflows via an official Python MCP Server and Client.
  3. Build a hybrid RAG pipeline supporting English and Tamil queries with strict `hotel_id` isolation.
  4. Integrate browser-based Speech-to-Text (STT), Text-to-Speech (TTS), and privacy-rounded location discovery.
  5. Conduct security hardening and automated unit/integration testing across Python, Express, and React.

## 7. Research Questions
1. **RQ1:** How can MCP decouple LLM tool calling from Express booking validation while preventing unauthorized or duplicate bookings?
2. **RQ2:** How does a hybrid (vector + lexical) MongoDB RAG baseline perform on hotel-specific policy isolation and multilingual (English/Tamil) retrieval?
3. **RQ3:** How can persistent conversation memory and Clerk token verification be integrated without duplicating existing `SmartStayX` hotel/booking collections?

## 8. Literature Review (Foundational Technologies)
- **Model Context Protocol (MCP):** Open protocol standardizing how AI hosts discover and invoke external tools, resources, and prompts over `stdio` or HTTP transports (`modelcontextprotocol.io`).
- **Retrieval-Augmented Generation (RAG):** Grounds generative responses in external retrieved documents to reduce hallucination on domain-specific policies.
- **Role-Based & Token-Based Access Control:** Delegating JWT verification to the existing Clerk-protected Express backend ensures a single source of truth for user identity.
- **Browser Web Speech API:** Enables client-side `SpeechRecognition` and `speechSynthesis` without external audio-streaming infrastructure, subject to browser voice availability.

## 9. Existing System Analysis
Before this work, `hotel-chatbot/`:
- Stored `SESSIONS` in Python RAM (`agent.py`).
- Loaded `HOTEL` and `RECOMMENDATIONS` from static `hotel_data.py`.
- Used direct `tools.py` Python functions querying MongoDB directly for bookings, creating a parallel path alongside Express `/api/bookings/book`.
- Accepted unverified `session_id` / `X-User-Id` and lacked RAG, MCP, and voice controls.

## 10. Proposed System
The upgraded SmartStayX architecture introduces:
- **Dual-Database Single-Client Pattern (`db.py`):** One `MongoClient` serving `SmartStayX` (read-only domain data) and `SmartStayX_Chatbot` (6 chatbot collections).
- **MCP Layer (`mcp_server.py`, `mcp_client.py`):** 13 validated tools, 2 resources, and 1 prompt; booking tools proxy to Express APIs with Bearer JWT, availability recheck, price recalculation, explicit `confirmed=True`, and `Idempotency-Key`.
- **RAG Pipeline (`rag_pipeline.py`):** Chunking, deterministic 64-dim L2-normalized embeddings, hybrid scoring, `hotel_id` isolation, and source citations.
- **Security & Voice (`auth.py`, `voice_multilingual.py`, `ChatBot.jsx`):** Clerk token verification, `ALLOWED_ORIGINS` CORS, English/Tamil/Tanglish detection, STT/TTS, and rounded-coordinate location search.

## 11. Methodology
Iterative 8-phase engineering methodology:
1. Repository inspection -> 2. MongoDB chatbot database -> 3. MCP server & client -> 4. AI agent orchestrator (preserving configured LLM) -> 5. RAG knowledge base -> 6. Voice & multilingual AI -> 7. Security & QA testing -> 8. Academic documentation.

## 12. System Architecture
See [02_SYSTEM_DIAGRAMS.md](file:///d:/Afrij%20X/SmartStayX/docs/fyp/02_SYSTEM_DIAGRAMS.md) for the complete set of 7 architecture, UML, sequence, deployment, and ER diagrams.

## 13. Database Design
- **Main DB (`SmartStayX`):** Preserved untouched (`hotels`, `hoteltypes`, `rooms`, `bookings`, `chatbot_bookings`, `chatbot_service_requests`).
- **Chatbot DB (`SmartStayX_Chatbot`):** 7 collections initialized in [db.py](file:///d:/Afrij%20X/SmartStayX/hotel-chatbot/db.py):
  `chatbot_sessions`, `chatbot_messages`, `chatbot_faqs`, `chatbot_recommendations`, `chatbot_knowledge`, `chatbot_analytics`, and `chatbot_knowledge_chunks`.
  See [DATABASE.md](file:///d:/Afrij%20X/SmartStayX/hotel-chatbot/DATABASE.md) for full field and index specifications.

## 14. Implementation
- **Implemented & Verified:** `db.py`, `chat_store.py`, `auth.py`, `mcp_server.py`, `mcp_client.py`, `agent.py`, `app.py`, `rag_pipeline.py`, `voice_multilingual.py`, and `frontend/src/components/ChatBot.jsx`.
- **Preserved:** Existing Express backend (`backend/`), existing LLM model configuration (`LLM_MODEL`), and existing React booking flows.

## 15. Testing
All automated tests were executed after the final code edit:
- **Python (`hotel-chatbot/tests/`):** 35/35 passed (`unittest`).
- **Node.js (`backend/`):** 98/98 passed (`node --test`).
- **Frontend (`frontend/src/test/components/ChatBot.test.jsx`):** 6/6 passed (`vitest`).

## 16. Evaluation
See [03_RESEARCH_EVALUATION_AND_TESTS.md](file:///d:/Afrij%20X/SmartStayX/docs/fyp/03_RESEARCH_EVALUATION_AND_TESTS.md) for actual observed retrieval metrics (`Recall@3 = 1.000`, `Precision@3 = 0.375`, `AvgLatencyMs = 0.802 ms`), 10-thread concurrency results (`< 500 ms` per turn), and comparative analysis.

## 17. Discussion
Decoupling the AI agent from Express business logic via MCP eliminated duplicate booking rules and allowed server-side `auth_token` injection so the LLM never handles raw JWTs. Using a deterministic 64-dim hashing embedding baseline enabled offline reproducible RAG testing without external embedding API costs.

## 18. Limitations
1. Automated Python and React tests use mocked HTTP/DB doubles (`FakeClient`, mocked `requests`, mocked `SpeechRecognition`); live end-to-end latency depends on external LLM and MongoDB Atlas connectivity.
2. In-process rate limiting (`HITS` in `app.py`) and `_IDEMPOTENCY_CACHE` (`mcp_server.py`) are single-worker; multi-worker deployments require Redis.
3. Browser `SpeechRecognition` and Tamil `speechSynthesis` depend on client browser/OS support.
4. Deterministic hashing embeddings capture lexical/trigram similarity rather than deep cross-lingual synonyms.

## 19. Future Enhancements (Proposed — Not Yet Implemented)
1. Provision MongoDB Atlas `$vectorSearch` with dense neural embeddings (`text-embedding-004`) for semantic synonym matching.
2. Move Flask rate limiting and MCP idempotency cache to Redis (`backend/utils/redisClient.js` pattern).
3. Add server-side Whisper STT / Cloud TTS fallback for browsers lacking native Tamil voice synthesis.
4. Execute automated Playwright end-to-end tests against live Express + MongoDB + Flask processes.

## 20. Conclusion
SmartStayX successfully transforms a stateless hotel chatbot into a modular, security-hardened, MCP-enabled, RAG-grounded, and multilingual voice assistant while preserving the existing Express backend and React booking ecosystem.

## 21. References
1. Model Context Protocol (MCP) Official Documentation & Python SDK (`v1.28.1`): https://modelcontextprotocol.io/
2. MongoDB Documentation (Indexes & TTL Collections): https://www.mongodb.com/docs/
3. Clerk Authentication Documentation (`@clerk/express`): https://clerk.com/docs
4. Web Speech API (`SpeechRecognition` & `SpeechSynthesis`), MDN Web Docs: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API
5. Express.js Documentation: https://expressjs.com/
6. React & Vite Documentation: https://react.dev/
