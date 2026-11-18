# SmartStayX — Architectural & Design Decisions

**Document ID:** DECISIONS-2026-001  
**Status:** Approved & Implemented  
**Scope:** Complete Hospitality Redesign & Full-Stack Platform Refinement

---

## Decision 1: Design System & Color Palette
- **Context:** The existing theme used a generic dark blue gradient (`#07111f`) with gold accents (`#d4a85f`). The client requirements specify a 2026 modern editorial luxury hospitality aesthetic.
- **Decision:** Transition to an editorial hospitality palette featuring:
  - Deep Forest Green (`#0F291E` / `#16382B`)
  - Warm Ivory (`#FBF9F4`)
  - Sand & Stone (`#E8DFD1` / `#D4C7B5`)
  - Soft Beige (`#F3EFE6`)
  - Muted Gold (`#C89D56` / `#DFB770`)
  - Charcoal & Warm Grey (`#1A1C1B` / `#2D312E`)
- **Compatibility:** Retain CSS token aliases so existing classes referencing `--color-primary`, `--color-bg`, etc., map seamlessly without layout breaks while delivering the editorial aesthetic.

## Decision 2: Preservation of Existing Backend Services & APIs
- **Context:** The existing backend has robust MongoDB models, Redis locking, Clerk authentication, dynamic pricing algorithms, and Stripe checkout pipelines.
- **Decision:** Do NOT rewrite the backend or replace Mongoose schemas. Enhance existing endpoints with additional validation and front-end state synchronization where needed. Ensure zero regressions in `bookingService.js` and `roomService.js`.

## Decision 3: Reusable Component Library Architecture
- **Context:** Individual pages had scattered input styles and card markup.
- **Decision:** Establish a unified, accessible component library following WCAG 2.2 AA standards:
  - Form controls: `DateRangePicker`, `GuestCounter`, `LuxurySelect`, `AvailabilitySearchBar`
  - Cards & Displays: `HotelCard`, `RoomCard`, `KpiMetricCard`, `StatusBadge`, `BentoGrid`
  - Feedback & Navigation: `BookingSummaryDrawer`, `ModernModal`, `RoomCalendarBoard`
- **Location:** `client/src/components/ui/` and centralized export for zero code duplication.

## Decision 4: AI Capabilities Preservation & Modernization
- **Context:** The floating ChatBot was disabled in `App.jsx`, yet conversational AI is a core differentiator of SmartStayX.
- **Decision:**
  1. Re-enable and upgrade `ChatBot.jsx` into an editorial luxury concierge drawer.
  2. Maintain dual execution: rule-based intent matching for instant zero-latency responses + backend OpenAI proxy integration for natural language questions.
  3. Keep the interactive AI Trip Planner connected to backend places and itinerary APIs.

## Decision 5: Complete Booking Engine Workflow
- **Context:** The previous booking modal had basic step transitions and did not clearly present the full breakdown of rate plans, guest details, dynamic pricing surcharges, and confirmation artifacts.
- **Decision:** Implement a complete 9-phase online booking engine workflow:
  1. Date & Occupancy Search
  2. Hotel Selection
  3. Room Selection
  4. Rate Plan & Cancellation Option Selection
  5. Add-on Services (Airport transfer, Breakfast, Spa pass)
  6. Guest Contact & Special Requests
  7. Booking Summary Review (Nights, Multipliers, Discounts, Tax breakdown)
  8. Payment Execution (Stripe Elements / Checkout or Pay at Hotel)
  9. Printable & Shareable Confirmation Pass with unique reference and QR verification
