# SmartStayX — Dark Luxe Design System

**Document Version:** 3.0.0
**Scope:** Brand Identity, Colour System, Typography, Spacing, Elevation, Motion, Components

---

## 1. Design Direction

SmartStayX is a premium hospitality product. The visual language is architectural and restrained:

- **Atmosphere:** Warm, tactile, editorial.
- **Principles:** Generous whitespace; bento-style content grouping; serif display headings paired with a modern grotesk UI face; hairline borders and restrained elevation.
- **Primary theme:** Dark. Light is a complete inverse, not an afterthought.

---

## 2. Approved Palette

| Name | Value | Role |
|---|---|---|
| Black | `#0E0E0E` | Primary dark background, text on Gold |
| Espresso | `#1F1B16` | Dark surfaces, cards, elevated panels |
| Gold | `#B98A2F` | Primary action and brand accent |
| Ivory | `#EDE6D6` | Light background, primary dark-mode text |
| Bronze | `#5C4A32` | Borders, secondary surfaces, light-mode primary |

These five values are the **only** literals defined in `frontend/src/styles/tokens.css`. Every other colour is derived with `color-mix()` from them, exposed as a semantic token.

### Legacy aliases

`--palette-ink`, `--palette-slate`, `--palette-teal`, `--palette-steel`, `--palette-mist`, `--color-gold`, `--color-steel` and `--color-muted` are preserved and remapped to the Dark Luxe palette so existing consumers keep working.

### Semantic token groups

`--color-bg*`, `--color-surface*`, `--color-text*`, `--color-border*`, `--color-primary*`, `--color-secondary*`, `--state-*`, `--color-success|warning|error|info`, `--shadow-*`, `--radius-*`, `--space-*`, `--text-*`, `--duration-*`, `--ease-*`.

### Accessibility

- Ivory on Black: **15.5:1**
- Black on Gold: **6.2:1** (all Gold buttons use `--color-text-on-accent`)
- Bronze on Ivory: **6.8:1**

Status hues are tuned per theme and stored in semantic tokens; no raw hex appears in components.

---

## 3. Typography

- **Display / headings:** Playfair Display — `--text-display: clamp(2.5rem, 5vw + 1rem, 5.2rem)`
- **Body / controls:** Inter
- **Eyebrows / kickers:** Space Grotesk, uppercase, `0.28em` tracking

---

## 4. Layout & Elevation

- Bento grid: 12-column grid with `--space-5` gutters; cards use `.bento-card` / `.luxury-card`.
- Radius scale: `--radius-xs` 6px → `--radius-xl` 26px → `--radius-pill`.
- Shadows: `--shadow-sm|md|lg|xl` plus `--shadow-glow` for Gold accents.
- Responsive: `sm`, `md`, `lg`, `xl` breakpoints; all shells are fluid from 320px upward.

---

## 5. Theming

Theme lives in `AppContext` (`smartstayx-theme` in `localStorage`), applied as both `.dark`/`.light` classes and `data-theme` on `<html>`. `index.html` applies the stored value before first paint. Tailwind's `dark:` variant is overridden with `@custom-variant dark (&:where(.dark, .dark *))` so it follows the app toggle rather than the OS.

Theme-aware Tailwind utilities are generated in `index.css` via `@theme inline`: `bg-ink`, `bg-panel`, `bg-surface`, `text-ivory`, `text-adaptive`, `text-gold`, `text-muted`, `border-line`, `bg-ok|warn|alert|notice`, `text-on-accent`.

---

## 6. Component Library

Single entry point: `frontend/src/components/ui/index.js`.

| Brief name | Implementation |
|---|---|
| LuxuryButton / LuxuryInput / LuxurySelect | `Button`, `Input`, `Select` (+ named aliases) |
| DateRangePicker / GuestCounter / AvailabilitySearchBar | dedicated primitives |
| HotelCard / RoomCard | dedicated cards |
| StatusBadge / KpiMetricCard | `StatusBadge`, `KpiCard` |
| BookingSummaryDrawer / ModernModal / LoadingSkeleton | `Drawer`, `Modal`, `Skeleton` |
| EmptyState / ErrorState | `FeedbackStates.jsx` |

Owner pages import `StatusBadge` through the legacy `components/dashboard/shared/StatusBadge.jsx` path, which now re-exports the single UI implementation.
