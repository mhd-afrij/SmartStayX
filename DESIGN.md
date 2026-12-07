---
world: warm-editorial-hospitality
mode: operate
updated: 2026-12-07
---

# SmartStayX — Design System

## 1. Direction

**The Linen Ledger.** Warm editorial hospitality drawn from the print culture of grand hotels: ivory paper stock, dense ink, brass foil, ruled tables, small caps for labels, tabular figures for money. The console reads like a well-kept front desk ledger; the guest site reads like the hotel's own stationery.

The direction was chosen by the owner in this session ("warm editorial, light-first") and is a binding brand commitment, not a menu.

What it refuses: obsidian dashboards with glowing glass cards, gradient text, sparklines as decoration, monospace for "technical" flavour, and one entrance animation repeated on every section.

## 2. Palette

Light is the primary theme. Dark is the same materials at night.

| Role | Light | Dark | Notes |
|---|---|---|---|
| Page ground | `#F7F3EA` | `#121713` | warm paper / warm near-black |
| Raised surface | `#FFFDF8` | `#1A201B` | cards, tables, top bar |
| Sunken surface | `#EFE9DD` | `#0D110E` | toolbars, table headers |
| Ink (primary text) | `#1C231F` | `#F4F0E6` | near-black green / ivory |
| Muted text | `#5A635C` | `#A8B0A9` | ≥4.5:1 on its ground |
| Hairline | `#DDD4C3` | `#2C352E` | 1px rules, table dividers |
| Strong line | `#BDB097` | `#3D473F` | inputs, focus-adjacent borders |
| Brass | `#8A6A34` | `#D6B36A` | accent text, active markers, links |
| Pine (action) | `#1F4A3B` | `#CFE8DA` inverse | primary buttons |
| Success | `#2F6B4F` | `#7FC29C` | confirmed, paid, ready |
| Warning | `#8A5A16` | `#E0B25E` | pending, cleaning, low stock |
| Danger | `#A33E30` | `#E58B7C` | cancelled, unpaid, maintenance |
| Info | `#2E5C7A` | `#8FB6D4` | in-house, neutral notices |

Brass is never the primary button fill; it is the metal accent (active nav marker, links, small caps). Pine carries primary action so the interface does not turn into a wall of gold.

Status badges: tinted ground (10–12% of hue), hue-coloured text and a 1px border of the same hue at 30%. Never a solid saturated fill.

## 3. Typography

- **Console:** Inter only. Headings 600, body 400/500, labels 500 in 11–12px with `0.08em` tracking. Fixed rem scale, ratio ≈1.2:
  - page title 24px / 32
  - section title 16px / 24
  - body 14px / 22
  - small 13px / 20
  - label 11px / 16, uppercase
  - data display 28–32px / 36, `font-variant-numeric: tabular-nums`
- **Guest brand display:** Cormorant Garamond, weight 400–500, for hero and section titles only.
- No fluid clamp inside the console. No display serif in tables, buttons, labels, or data.
- `font-space` is remapped to Inter with tabular numerals; Space Grotesk is removed from UI use.

## 4. Layout

- Owner shell: 264px grouped sidebar, 64px top bar, content max-width 1440px, page gutters 24px (16px under 640px).
- Sidebar groups: *Today* (Dashboard, Front Desk, Housekeeping), *Property* (Rooms, Hotel, Destinations, Offers), *Money* (Payments, Pricing, Reports), *People* (Staff, Services, Reviews, Testimonials). Maximum two levels; no nested menus.
- Dashboard rhythm: header → today strip (arrivals/departures) → KPI row → revenue + mix → reservations → maintenance. Cards are 12px radius, 1px hairline, no resting shadow.
- Tables: sticky header, 44px rows, right-aligned numeric columns, horizontal scroll wrapper below 900px; below 720px the reservations table becomes a stacked card list instead of a squeezed grid.

## 5. Components

Shared, token-driven primitives (single import from `components/ui`):

- `Button` — primary (pine), secondary (paper + strong border), ghost, danger. 36/40/44px heights. 8px radius. Loading spinner reserves width.
- `Input` / `Select` — 40px, 8px radius, strong hairline, label above, error text below; focus ring 2px brass at 35%.
- `StatusBadge` — one vocabulary for bookings, payments, rooms, staff.
- `Card` / `SectionHeader` — title, description, optional action; no nested cards.
- `StatTile` — label, value, one line of context (window or denominator). No sparkline.
- `EmptyState` / `ErrorState` / `Skeleton` — teach the next action; skeletons mirror real layout.
- `Modal` — only for destructive confirmation or protected focus. Escape closes, focus trapped and restored.
- `DataTable` — sorting, search, pagination, row actions; consistent across pages.

## 6. Motion

150–200ms, `cubic-bezier(0.22, 0.61, 0.36, 1)`. Motion only for state: hover, focus, drawer, dropdown, status change. No page-load choreography, no staggered card entrances. Respect `prefers-reduced-motion`.

## 7. Accessibility

- Body and placeholder text ≥4.5:1; large text ≥3:1.
- Focus visible on every interactive element, 2px brass ring with 2px offset.
- Icon-only buttons carry `aria-label`; dropdowns close on Escape and outside click.
- Dialogs use `role="dialog"`, `aria-modal`, labelled title, focus trap, restore focus.
- Tables keep semantic `<table>` with `<th scope="col">`; mobile card fallback keeps labels.
- Touch targets ≥40px on the console, ≥44px on guest mobile.

## 8. Contracts

- Tailwind utilities (`bg-ink`, `text-adaptive`, `bg-panel`, `text-gold`, `border-line`, `bg-ok|warn|alert|notice`) keep their names but map to semantic CSS variables, so existing pages inherit the new world.
- Semantic variables in `styles/tokens.css`; `index.css` maps them into Tailwind via `@theme inline`.
- Theme is stored in `localStorage` (`smartstayx-theme`) and applied as `.light`/`.dark` plus `data-theme` on `<html>`. Default is light; the inline script in `index.html` prevents a flash.
- Migration status: the owner console is The Linen Ledger. Public pages are still dark-authored and render inside `.legacy-dark` in `App.jsx` so their white-on-dark text stays legible; remove that class per page as each public page moves to the linen palette.
- Base element styles live in `@layer base`; never leave `color` rules unlayered or they override Tailwind text utilities.
