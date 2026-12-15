# SmartStayX — Final Demonstration Script & Presentation Slides

## 1. Live Demonstration Script (9 Scenarios)

| # | Scenario | User Action / Prompt | Expected System Behavior |
| :-: | :--- | :--- | :--- |
| 1 | **Hotel Search** | *"I need a hotel in Colombo."* | Calls MCP `search_hotels(city="Colombo")`; lists live hotels from Express. |
| 2 | **Hotel Type Filter** | *"Show me boutique hotels."* | Calls MCP `get_hotel_types()` / `search_hotels(hotel_type="BOUTIQUE")`. |
| 3 | **Room Availability** | *"Is a Deluxe Suite free from Dec 20 to Dec 22?"* | Calls MCP `check_availability`; reports live availability (`is_available`). |
| 4 | **Price Calculation** | *"How much will it cost for 2 guests?"* | Calls MCP `calculate_price`; returns server-side total price & breakdown. |
| 5 | **Booking Confirmation** | *"Yes, confirm the booking."* | Verifies `auth_token`, `confirmed=True`, rechecks availability & price, calls Express `/api/bookings/book` with `Idempotency-Key`. |
| 6 | **Booking Status** | *"Show my booking status."* | Calls MCP `get_guest_booking_history` / `get_booking_status` with server-injected JWT. |
| 7 | **Hotel Policy (RAG)** | *"What is the cancellation policy?"* | Retrieves grounded chunks from `chatbot_knowledge_chunks` with source citation. |
| 8 | **Tamil Voice Assistant** | Select `TA`, click Mic, say *"கொழும்பில் ஒரு ஹோட்டல் வேண்டும்"* | `SpeechRecognition` (`ta-IN`) transcribes; `detect_language` returns `ta`; replies in Tamil; Speaker button reads aloud. |
| 9 | **Trip Itinerary** | *"Plan a 3-day trip to Galle for 2 guests, budget $600."* | Calls MCP `plan_trip`; returns hotels, attractions, itinerary, and clearly labeled estimated cost. |

---

## 2. Presentation Slide Outline (12 Slides)
1. **Title Slide:** SmartStayX — MCP-Enabled Intelligent Multi-Hotel Booking & Travel Assistant
2. **Problem Statement:** Stateless chatbots, hardcoded policies, unstandardized tool calling, security risks
3. **Aim & Objectives:** Persistent MongoDB memory, MCP integration, RAG, Tamil/English voice
4. **System Architecture:** React + Express + Flask + FastMCP (`stdio`) + MongoDB dual-DB
5. **MongoDB Chatbot Database (`SmartStayX_Chatbot`):** 7 collections, TTL retention, user isolation
6. **MCP Hotel Integration:** 13 validated tools, resources, prompts, booking safety checks
7. **AI Agent Orchestrator:** Configured LLM preservation, server-side JWT injection, 503/504 bounded retries
8. **RAG Knowledge Base:** Chunking, 64-dim embeddings, hybrid retrieval, `hotel_id` isolation
9. **Voice & Multilingual AI:** EN/TA/Tanglish detection, Web Speech STT/TTS, rounded-coordinate location
10. **Security Hardening:** Anti-spoofing `auth.py`, strict CORS, prompt-injection & non-idempotent guards
11. **Testing & Evaluation:** 35/35 Python, 98/98 Express, 6/6 Frontend, `Recall@3 = 1.000`
12. **Conclusion & Future Work:** Atlas `$vectorSearch`, Redis rate limiting, Playwright E2E
