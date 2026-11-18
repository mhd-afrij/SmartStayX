# SmartStayX — 2026 Editorial Luxury Hospitality Design System

**Document Version:** 2.0.0  
**Scope:** Brand Identity, Color Systems, Typography, Bento Grids, Elevation & Motion

---

## 1. Design Direction & Brand Essence
SmartStayX blends the calm elegance of high-end boutique hospitality with cutting-edge AI architecture. The visual language evokes tactile luxury:
- **Atmosphere:** Natural, serene, refined, architectural.
- **Principles:**
  - **Generous Whitespace:** Breathing room between elements allows typography and photography to command attention.
  - **Bento-Grid Composition:** Asymmetric, purposeful content grouping that displays multi-faceted hotel services and analytics without visual clutter.
  - **Editorial Typography:** Classic serif headings with balanced proportions, paired with ultra-legible modern grotesk UI body copy.
  - **Subtle Organic Borders:** 16px to 28px rounded contours, 1px hair-thin sand/stone borders, and restrained elevation shadows.

---

## 2. Color Palette & Token Architecture

### Core Palette
- **Deep Forest Green** (`#0F291E`, `#163B2C`, `#20523E`): Grounded authority, organic sanctuary, and luxury hospitality hallmark.
- **Warm Ivory & Soft Beige** (`#FAF8F5`, `#F4EFEA`, `#ECE3DA`): Warm background textures replacing stark clinical whites.
- **Sand & Stone** (`#E8DFD1`, `#D1C0AB`, `#A89882`): Natural stone elements used for cards, dividers, and neutral surface fills.
- **Muted Gold Accent** (`#C49A47`, `#D8B369`, `#E8CB8F`): Used intentionally for VIP ratings, dynamic savings callouts, and primary booking accents.
- **Charcoal** (`#181918`, `#262725`): High-contrast text and crisp typography.

### Semantic Tokens (Light & Dark Support)
| Token Name | Light Value | Dark Value | Purpose |
|---|---|---|---|
| `--color-primary` | `#163B2C` (Forest) | `#C49A47` (Gold) | Primary CTA buttons, key navigation, brand anchors |
| `--color-secondary` | `#C49A47` (Gold) | `#2B6950` (Forest Green) | Badges, highlights, secondary CTAs |
| `--color-bg` | `#FAF8F5` (Warm Ivory) | `#09130E` (Deep Forest Charcoal) | Root background |
| `--color-surface` | `#FFFFFF` (Pure Card) | `#13241C` (Deep Forest Surface) | Cards, modals, drawers |
| `--color-border` | `#E8DFD3` (Sand) | `rgba(226, 236, 231, 0.12)` | Component borders |
| `--color-text` | `#181918` (Charcoal) | `#F4EFEA` (Warm Ivory) | Primary body & headings |
| `--color-text-muted` | `#6E716D` (Warm Slate) | `#A6B3AC` (Muted Sage) | Captions, secondary labels |
| `--color-success` | `#1B7340` | `#54D189` | Confirmed bookings, available rooms |
| `--color-warning` | `#995B00` | `#FFB340` | Low availability, pending holds |
| `--color-error` | `#B3261E` | `#FF6E66` | Cancellation, invalid dates |
| `--color-info` | `#17548A` | `#5FAEFF` | AI notifications, itinerary tags |

---

## 3. Typography Architecture

- **Headings & Editorial Display:** `Playfair Display` (serif)
  - Display: `clamp(2.5rem, 5vw + 1rem, 5.2rem)`
  - H1: `clamp(2rem, 3.5vw + 0.5rem, 3.6rem)`
  - H2: `clamp(1.6rem, 2.5vw + 0.3rem, 2.4rem)`
- **Body & Controls:** `Inter` (sans-serif)
  - Body: `clamp(0.95rem, 0.2vw + 0.9rem, 1.05rem)`
  - Medium/Semibold weights for interactive buttons and labels.
- **Eyebrows & Micro-kicker:** `Space Grotesk` (all-caps, tracking `0.28em`, 11px)

---

## 4. Bento Grids & Layout Foundations

The bento layout organizes multi-dimensional hotel experiences into modular, aesthetic tiles:
- Hero: Cinematic image carousel + floating search bar with sticky date and guest selector.
- Hotel & Room Showcase: 3-column / 4-column responsive bento cards with image carousels, dynamic pricing tags, verified star ratings, and instant booking action buttons.
- Dashboard: 4-tile bento overview for KPIs, occupancy rates, ADR, and RevPAR.
