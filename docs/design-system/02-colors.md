# 02 · Colors

All colors are defined as semantic tokens. **Components never use raw hex values**, only tokens, so the theme can switch.

## Light theme ("Ivory")

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FAF9F5` | Page background |
| `--bg-subtle` | `#F5F3EC` | Alternating section background |
| `--surface` | `#F0EEE6` | Cards, inputs, panels |
| `--surface-raised` | `#FFFFFF` | Modals, dropdowns, booking bar |
| `--border` | `#E3DFD3` | Hairlines, dividers |
| `--border-strong` | `#CFCABB` | Input borders, hover borders |
| `--text` | `#1F1E1D` | Headings, primary text |
| `--text-muted` | `#5E5D59` | Body secondary, captions |
| `--text-subtle` | `#6F6D66` | Placeholders, meta |
| `--accent` | `#B5553A` | Primary buttons, links, focus |
| `--accent-hover` | `#9C4630` | Hover on accent |
| `--accent-soft` | `#F3E2DB` | Accent tint backgrounds, badges |
| `--on-accent` | `#FFFFFF` | Text on accent |
| `--gold` | `#7A5F26` | Stars, eyebrow labels, ornaments |
| `--gold-soft` | `#EFE6D2` | Gold tint background |
| `--overlay` | `rgba(31,30,29,0.55)` | Modal backdrop |
| `--scrim` | `linear-gradient(to top, rgba(20,19,18,.65), rgba(20,19,18,0))` | Hero/image text scrim |

## Dark theme ("Charcoal")

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#1A1917` | Page background |
| `--bg-subtle` | `#1F1E1C` | Alternating section background |
| `--surface` | `#232220` | Cards, inputs, panels |
| `--surface-raised` | `#2D2B28` | Modals, dropdowns, booking bar |
| `--border` | `#3A3835` | Hairlines, dividers |
| `--border-strong` | `#524F4A` | Input borders, hover borders |
| `--text` | `#F5F3EC` | Headings, primary text |
| `--text-muted` | `#B5B1A6` | Body secondary, captions |
| `--text-subtle` | `#8F8B82` | Placeholders, meta |
| `--accent` | `#E08A6B` | Primary buttons, links, focus |
| `--accent-hover` | `#EBA085` | Hover on accent |
| `--accent-soft` | `#3A2A24` | Accent tint backgrounds, badges |
| `--on-accent` | `#1A1917` | Text on accent |
| `--gold` | `#D4B070` | Stars, eyebrow labels, ornaments |
| `--gold-soft` | `#332C1E` | Gold tint background |
| `--overlay` | `rgba(0,0,0,0.65)` | Modal backdrop |
| `--scrim` | `linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,0))` | Hero/image text scrim |

## Status colors

| Token | Light | Dark | Use |
|---|---|---|---|
| `--success` | `#3F6B4A` | `#7FB88D` | Booking confirmed |
| `--warning` | `#8A6414` | `#E0B35A` | Limited availability |
| `--danger` | `#A63D2F` | `#E8806F` | Errors, sold out |
| `--info` | `#3A5F7D` | `#7FA9CC` | Notices |

## Usage ratios (60 / 30 / 10)
- **60%** `--bg` and `--bg-subtle`
- **30%** `--surface`, text, borders
- **10%** `--accent` and `--gold` combined

## Contrast (WCAG, measured)

| Pair | Light | Dark | Level |
|---|---|---|---|
| `--text` on `--bg` | 15.8 : 1 | 15.8 : 1 | AAA |
| `--text-muted` on `--bg` | 6.3 : 1 | 8.2 : 1 | AA |
| `--text-subtle` on `--bg` | 4.9 : 1 | 5.2 : 1 | AA |
| `--accent` on `--bg` (links) | 4.6 : 1 | 6.7 : 1 | AA |
| `--on-accent` on `--accent` (buttons) | 4.9 : 1 | 6.7 : 1 | AA |
| `--gold` on `--bg` | 5.7 : 1 | 8.6 : 1 | AA |
| `--text` on `--surface` | 14.3 : 1 | 14.3 : 1 | AAA |

## Rules
- Text on `--accent` always uses `--on-accent`.
- Don't use `--text-subtle` below 14px except for placeholders.
- Never place `--gold` text on `--accent` or `--accent-soft`.
- Dark-mode accent is lighter on purpose. Don't reuse the light-mode accent on dark backgrounds.
