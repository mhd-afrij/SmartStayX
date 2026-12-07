# 05 · Components

All values reference tokens from `02-colors.md`, `03-typography.md` and `04-spacing-layout.md`.

## Buttons

| Variant | Background | Text | Border | Hover |
|---|---|---|---|---|
| Primary | `--accent` | `--on-accent` | none | `--accent-hover` |
| Secondary | transparent | `--text` | `1px --border-strong` | bg `--surface` |
| Ghost / Link | transparent | `--accent` | none | underline |
| On-image (hero) | `rgba(255,255,255,.12)` + blur | `#FFFFFF` | `1px rgba(255,255,255,.5)` | bg `rgba(255,255,255,.22)` |

| Size | Height | Padding X | Font |
|---|---|---|---|
| sm | 36px | 16px | 13px |
| md | 48px | 28px | 14px |
| lg | 56px | 36px | 14px, tracking 0.08em |

- Radius `--radius-sm`. Min touch target 44×44px.
- Disabled: 45% opacity, no hover, `cursor: not-allowed`.
- Focus: 2px `--accent` ring, 3px offset.

## Header / Navigation
- Height 80px desktop, 64px mobile.
- Over hero: transparent with white text and logo. After 80px scroll: `--bg` at 90% opacity + `backdrop-filter: blur(12px)` + bottom hairline.
- Nav links: 14px Inter 500, uppercase, tracking 0.08em, `--text-muted` → `--text` on hover, with a 1px gold underline sliding in.
- Right side: language, theme toggle (sun/moon icon, 40px), "Book now" primary button (sm).
- Mobile: full-screen drawer on `--bg`, links in serif 32px.

## Hero
- Full viewport height (`100svh`, min 640px), image with `--scrim` overlay.
- Eyebrow (gold-tinted `#E3C98F` on image), `display-xl` headline in white, `body-lg` subline at 85% white.
- Booking bar overlaps the hero bottom edge.

## Booking bar (key component)
- Background `--surface-raised`, radius `--radius-md`, `--shadow-lg`, padding 24px.
- Fields: Check-in · Check-out · Guests · Rooms · Primary button "Check availability".
- Field label: eyebrow style (muted). Value: 16px `--text`. Divider between fields: 1px `--border`.
- Sticky on scroll below hero (compact, 72px tall).
- Mobile: collapses to one button that opens a bottom sheet.

## Inputs
- Height 52px, bg `--surface`, border `1px --border-strong`, radius `--radius-sm`, padding 0 16px.
- Label above, 12px eyebrow style. Placeholder `--text-subtle`.
- Focus: border `--accent` + 3px ring `--accent-soft`.
- Error: border `--danger`, message 13px in `--danger` with icon.

## Room card
- bg `--surface`, radius `--radius-md`, border `1px --border`, overflow hidden.
- Image 4:3, hover zoom 1.04.
- Body padding 24px: eyebrow (size · beds), `h3` name, 2-line `body-sm` muted description, amenity icons row (20px, `--text-muted`).
- Footer: price `From $420` (`price` token, "/ night" in `body-sm` muted) + secondary button "View".
- Hover: `translateY(-4px)`, `--shadow-md` (light) or border `--border-strong` (dark).

## Amenity icon row
- Line icons, 1.5px stroke, 20–24px, `--text-muted`. Label 13px.
- Use Lucide or Phosphor (light weight). Never filled or multi-color icons.

## Section header
```
EYEBROW (gold)
H2 serif
body-lg muted, max 56ch
thin gold rule 48px × 1px (optional)
```
Left-aligned by default, centered for short sections.

## Testimonial
- Serif italic quote 28–32px, `--text`. Author in eyebrow style. 5 gold stars (16px).
- Background `--bg-subtle`, 128px vertical padding.

## Gallery
- Masonry grid, 12px gap, radius `--radius-sm`.
- Click opens lightbox: `--overlay` backdrop, image centered, caption in 14px, keyboard arrows/escape.

## Offers / Promo banner
- bg `--gold-soft`, text `--text`, eyebrow `--gold`, 1px `--border` top and bottom.

## Badges / Tags
- Pill, 12px uppercase, tracking 0.1em, padding 4×10px.
- Default: bg `--surface`, text `--text-muted`. Accent: bg `--accent-soft`, text `--accent`. Gold: bg `--gold-soft`, text `--gold`.

## Modal / Drawer
- bg `--surface-raised`, radius `--radius-lg`, padding 32px, backdrop `--overlay` + `blur(4px)`.
- Max width 560px; close button 40px, top right. Enter 400ms fade + 16px rise.

## Toast
- bg `--surface-raised`, 1px `--border`, 4px left border in status color, `--shadow-md`.

## Footer
- bg `--bg-subtle` (light) / `#141311` (dark), top hairline.
- 4 columns: brand + address, Explore, Services, Newsletter.
- Newsletter: single input + icon button. Legal row at 12px `--text-subtle`.
- Large serif wordmark at 48px as the footer signature.

## Reviews / Rating
- Score in serif 48px, 5 stars in `--gold`, count in `body-sm` muted.
