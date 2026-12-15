# SmartStayX — Product Context

<!-- impeccable:product-schema 1 -->

## Platform

web

## What it is

SmartStayX is a hotel booking platform with two products sharing one codebase:

1. **Guest site** — discover hotels and rooms, compare prices, book, pay, manage trips, plan itineraries.
2. **Owner console** — run the property: rooms, reservations, front desk, housekeeping, payments, staff, offers, reviews, reports, pricing.

One sentence: *a single system where a guest's booking becomes the hotel's operating record.*

## Who uses it, and where

- **Guests** — leisure travellers comparing stays on a laptop at night or a phone on the move. They need confidence (photos, price, policy) and a short path to a confirmed booking.
- **Owners / front-desk staff** — hoteliers at a desk in daylight, often during a shift, with several tasks open at once. They need fast scanning, reliable status changes, and no ambiguity about money or room state.
- **Housekeeping / service staff** — shared or mobile screens, one-handed use, short sessions.

The owner console is the primary surface for this redesign. It is an Operate surface: familiarity, density, and legibility beat expression.

## Product truth and constraints

- Stack: React 19 + Vite + Tailwind CSS 4 + React Router 7 + Clerk auth; Node/Express + MongoDB + Stripe behind `/api`.
- Existing API contracts, auth, schemas, and business rules are authoritative. UI work must not break them.
- Real data only. No invented metrics, fake live activity, or buttons that pretend to act. Derived values must be labelled with their source or window (e.g. "last 7 days").
- Currency is selected globally; every monetary value must use the selected currency, never a hardcoded `$`.
- Money, booking status, and room availability are the trust-critical states. They get explicit, consistent treatment.
- Light-first interface. Dark mode is a complete inverse, not a tint.

## Brand commitments (pinned by the owner)

- **World:** warm editorial hospitality — the print heritage of grand hotels: ivory paper, ink, brass foil, fine rules, tabular figures.
- **First surface:** the owner dashboard, followed by the owner shell and the rooms console.
- **Craft bar:** Aman / Rosewood / Firmdale print and digital — quiet, warm, expensive, never decorative for its own sake.
- **Palette:** warm ivory ground, near-black green ink, brass accent, pine green for primary action. Status colours are semantic and legible, never decorative.
- **Type:** one sans (Inter) carries the console; Cormorant Garamond is reserved for brand-scale display on guest surfaces. No monospace-as-costume for numbers; use tabular numerals.
- **Rejected:** neon gradients, glassmorphism as default, oversized cards, sparkline decoration, staggered page-load choreography, and the generic "dark dashboard with glowing widgets" look.

## Scope guardrails

- Keep every existing route and feature. Improve structure and presentation; do not delete modules.
- Reuse the existing UI primitives and extend them; no parallel component library.
- Owner routes live under `/Owner`; guest routes are public. Do not move or rename routes.
- Backend changes are additive only (extra aggregates or bug fixes), never contract-breaking.

## Assumptions (labelled)

- The owner console is used primarily in daylight; light-first is the correct default.
- Existing `frontend/.env` and `backend/.env` are valid for local development.
- The product's language is English; translations remain a future concern.

## Success

A hotelier can open the console, understand the day (occupancy, arrivals, departures, revenue, exceptions) in under ten seconds, and complete a status change or room update without guessing. A guest can browse and book without the interface getting in the way. Every screen looks like it came from the same product.

## Evidence on Hand

- The app's own real records: hotels, rooms, bookings, payments, staff and reviews in the local database.
- Property and room photos uploaded through Cloudinary.
- Reference images in `mockups/typography_contrast/`; design notes in `docs/design-system/` and `docs/DESIGN_SYSTEM.md`.
- No testimonials, press or benchmarks exist beyond real guest reviews; do not invent any.

## Product Principles

- One system, two surfaces: a guest's booking is the same record the hotel operates from.
- Real data only; label every derived value with its source or window.
- Money, booking status and room availability are trust-critical: explicit, consistent, never guessed.
- Extend the existing primitives and routes; nothing parallel.
- Restraint over decoration; warmth comes from materials, type and fine rules, not effects.

## Accessibility & Inclusion

- Standard good practice throughout: WCAG 2.2 AA contrast, full keyboard operation, visible focus, screen-reader labels, and respect for reduced motion.
