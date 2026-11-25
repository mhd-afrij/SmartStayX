# SmartStayX — Architectural & Design Decisions

**Document ID:** DECISIONS-2026-001  
**Status:** Approved — implementation verified 2026-11-22: 0 fully implemented, 5 partial  
**Scope:** Complete Hospitality Redesign & Full-Stack Platform Refinement

---

## Decision 1: Design System & Color Palette
- **Context:** The existing theme used a generic dark blue gradient (`#07111f`) with gold accents (`#d4a85f`). The client requirements specify a 2026 modern editorial luxury hospitality aesthetic.
- **Decision:** Transition to the approved Dark Luxe hospitality palette:
  - Black (`#0E0E0E`) — primary dark background and text on Gold
  - Espresso (`#1F1B16`) — dark surfaces and elevated panels
  - Gold (`#B98A2F`) — primary action and brand accent
  - Ivory (`#EDE6D6`) — light background and primary dark-mode text
  - Bronze (`#5C4A32`) — borders, secondary surfaces and light-mode primary
  - Dark is primary; light is a complete inverse. Green/Teal/Steel tonalities are not part of the brand.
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
- **Location:** `frontend/src/components/ui/` and centralized export for zero code duplication.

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

---

## Implementation Status — Phase 0 Verification (2026-11-22)

Method: static inspection of `HEAD 99b30fa` plus the dirty working tree; no application code was changed. "PARTIAL" means the intent exists in code but the stated acceptance criteria do not.

| # | Decision | Status | Verified evidence |
|---|----------|--------|-------------------|
| 1 | Dark Luxe hospitality palette | **IMPLEMENTED** | `frontend/src/styles/tokens.css` is the single source of truth for the approved Black/Espresso/Gold/Ivory/Bronze palette; legacy Ink/Slate/Teal/Steel/Mist aliases are preserved and remapped. `index.css` maps semantic Tailwind utilities and the app-owned `dark:` variant. Dark is primary; light is complete. |
| 2 | Preserve backend services and APIs | **PARTIAL** | Structure is preserved: `backend/services/bookingService.js`, `roomService.js`, all Mongoose models, Redis, Clerk and Stripe are still mounted (`backend/server.js:10-34,119-134`). "Zero regressions" is not verifiable from source, and fresh inspection found pre-existing Critical defects in that preserved code (see `PROJECT_AUDIT.md` §8.2). |
| 3 | Reusable component library | **IMPLEMENTED** | `frontend/src/components/ui/index.js` is the single entry point. Existing `Button`, `Input`, `Select`, `Modal`, `Drawer`, `Skeleton`, `KpiCard` and `HotelCard` are reused with named aliases for the brief's names; new thin primitives add `DateRangePicker`, `GuestCounter`, `AvailabilitySearchBar`, `RoomCard`, `EmptyState` and `ErrorState`. `StatusBadge` is deduplicated — the owner path re-exports the UI implementation. |
| 4 | AI capabilities preservation | **PARTIAL** | ChatBot is rendered (`frontend/src/App.jsx:5,110`) with rule matching (`ChatBot.jsx:48-57`) and an OpenAI backend proxy (`backend/controllers/chatController.js:9-54,105-157`), but the network call is awaited before rules for signed-in users (`ChatBot.jsx:97-100`), so "instant zero-latency" is false. Trip Planner calls only `/api/chat/message` (`TripPlanner.jsx:98`, `ItineraryTimeline.jsx:68`); the AI reply is discarded and no `/api/places/*` or `/api/itinerary` call exists. |
| 5 | Nine-phase booking engine + QR pass | **PARTIAL** | `BookingModal.jsx:22-23,258-266,679` implements 7 steps; hotel and room selection are not separate phases (room arrives as `initialRoom`, `:19,44`). No QR code exists anywhere in `frontend/src`. The confirmation "Reference Code" is the raw `idempotencyKey || _id` (`BookingModal.jsx:699`); the printable artifact is `InvoiceBill.jsx:8`, not a confirmation pass. |

### Decision status risks

- **High** — The document header previously claimed "Approved & Implemented" while all five decisions are partial. Any roadmap item marked done by inference from this document must be re-verified against source.
- **Medium** — Decision 2 was used as a reason not to touch backend code, but the preserved backend contains the Critical defects in `PROJECT_AUDIT.md` §8.2. Preservation does not imply correctness.
- **Medium** — Decision 4's "dual execution" and Decision 5's "9 phases" are the two largest contract gaps between documentation and shipped UI; Phase 3 guest work must not assume they exist.
