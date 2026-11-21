# SmartStayX — Component Library Documentation

**Scope:** Accessible, Production-Ready Shared Components for Guest & Management Experiences  
**Standards:** WCAG 2.2 AA, Keyboard Navigable, High-Contrast Theming, Framer Motion

---

## 1. Atoms & Primitives (`/src/components/ui/`)

### `Button`
- **Variants:**
  - `primary`: Gold (`#B98A2F`) gradient with Black (`#0E0E0E`) text (6.2:1). In light mode the accent becomes Bronze (`#5C4A32`) with Ivory (`#EDE6D6`) text (6.8:1).
  - `accent`: Same Gold treatment for reservations and featured actions.
  - `secondary`: Bronze surface with theme-adaptive text.
  - `ghost`: Transparent with subtle border.
  - `danger`: Deep crimson (`#B3261E`) for cancellations and deletions.
  - `outline`: High-contrast border with hover fill.
- **Sizes:** `sm`, `md`, `lg`
- **Props:** `loading` (shows accessible spinner), `icon`, `disabled`, `type`, `onClick`.

### `Input` & `Select`
- **Features:** Floating labels, error message announcements, leading/trailing icons, accessible focus states with 4px outline offsets, native date picker accessibility fixes.

### `StatusBadge`
- **Supported Statuses:** `pending`, `confirmed`, `checked_in`, `in_house`, `checked_out`, `completed`, `cancelled`, `expired`, `paid`, `unpaid`, `dirty`, `cleaning`, `inspected`, `ready`, `maintenance`.
- **Features:** Status pill with pulsating indicator dots for active states.

### `KpiCard`
- **Features:** Bento metric card displaying title, formatted numerical value, change percentage indicator, customizable icon, and loading skeleton state.

### `Modal` & `Drawer`
- **Features:** Framer Motion spring physics, `Escape` key close listener, background body scroll locking, click-outside backdrop dismissal, accessible header with title and close button.

### `Skeleton`
- **Features:** Shimmer loading state with customizable rounded corners.

---

## 2. Hospitality Domain Components

- `Hero`: Editorial hero with rotating luxury photography, search bar, and live destination queries.
- `AvailabilityBar`: Sticky floating availability bar with date picker, adult/child selector, and instant check.
- `HotelCard` & `RoomCard`: Bento luxury card with Cloudinary image gallery, amenities tags, star rating, dynamic price display, and booking CTA.
- `BookingModal`: 9-step booking workflow engine with live dynamic pricing quote calculation.
- `InvoiceBill`: Full guest folio receipt with line-item breakdowns, tax, discounts, and print/PDF trigger.
- `ChatBot`: AI concierge side-drawer connected to real backend booking context and OpenAI fallback.
- `CalendarView`: Interactive room planning board displaying occupied, confirmed, and pending reservations.
