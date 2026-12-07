# Premium Hotel Website — Design System

A warm, editorial, Claude-inspired design system for a luxury hotel website. Calm cream and charcoal surfaces, a clay accent, a muted brass gold, and elegant serif headlines. It ships with a matched **light** and **dark** theme.

## Files

| File | Contents |
|---|---|
| `01-design-principles.md` | Brand voice, visual rules, do and don't |
| `02-colors.md` | Full light and dark palettes, usage rules, contrast table |
| `03-typography.md` | Font families, type scale, weights, line height, responsive sizes |
| `04-spacing-layout.md` | Spacing scale, grid, breakpoints, radius, shadows, motion |
| `05-components.md` | Buttons, inputs, booking bar, cards, nav, footer, and more |
| `06-theming.md` | Light/dark switching logic, implementation, image handling |
| `07-tokens.css.md` | Copy-paste CSS variables for both themes |
| `08-accessibility.md` | Contrast, focus, motion, and QA checklist |

## Quick summary

- **Mood:** quiet luxury, warm, spacious, editorial
- **Light bg:** `#FAF9F5` · **Dark bg:** `#1A1917`
- **Accent:** clay `#B5553A` (light) / `#E08A6B` (dark)
- **Secondary accent:** brass `#7A5F26` (light) / `#D4B070` (dark)
- **Headings:** serif (Cormorant Garamond) · **Body:** sans (Inter)
- **Base size:** 16px, scale ratio 1.25 (Major Third), larger on display sizes
- **Themes:** system-aware, with a manual toggle stored in `localStorage`
