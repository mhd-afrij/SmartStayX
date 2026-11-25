# 04 · Spacing, Layout, Radius, Shadow, Motion

## Spacing scale (4px base)

| Token | Value | Use |
|---|---|---|
| `--space-1` | 4px | Icon gaps |
| `--space-2` | 8px | Tight inline gaps |
| `--space-3` | 12px | Input padding (vertical) |
| `--space-4` | 16px | Default gap |
| `--space-5` | 24px | Card padding, grid gutter |
| `--space-6` | 32px | Between related blocks |
| `--space-7` | 48px | Card groups |
| `--space-8` | 64px | Section padding (mobile) |
| `--space-9` | 96px | Section padding (tablet) |
| `--space-10` | 128px | Section padding (desktop) |
| `--space-11` | 160px | Hero / feature sections |

## Breakpoints

| Name | Min width | Columns | Gutter | Side margin |
|---|---|---|---|---|
| `xs` | 0 | 4 | 16px | 20px |
| `sm` | 640px | 8 | 20px | 32px |
| `md` | 768px | 8 | 24px | 40px |
| `lg` | 1024px | 12 | 24px | 64px |
| `xl` | 1280px | 12 | 32px | 80px |
| `2xl` | 1536px | 12 | 32px | auto |

## Containers

| Token | Max width | Use |
|---|---|---|
| `--container` | 1280px | Default page content |
| `--container-wide` | 1440px | Galleries, full-bleed headers |
| `--container-narrow` | 800px | Editorial text, policies |
| `--container-text` | 65ch | Paragraphs |

## Border radius

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 2px | Tags |
| `--radius-sm` | 4px | Inputs, buttons |
| `--radius-md` | 8px | Cards |
| `--radius-lg` | 16px | Image blocks, modals |
| `--radius-pill` | 999px | Badges, chips |

Luxury note: keep buttons at 2–4px, almost square, for a refined feel.

## Shadows

| Token | Light | Dark |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(31,30,29,.06)` | `none` (use border) |
| `--shadow-md` | `0 8px 24px rgba(31,30,29,.08)` | `0 8px 24px rgba(0,0,0,.35)` |
| `--shadow-lg` | `0 24px 60px rgba(31,30,29,.12)` | `0 24px 60px rgba(0,0,0,.5)` |

## Borders
- Hairline: `1px solid var(--border)`
- Input: `1px solid var(--border-strong)`
- Focus ring: `2px solid var(--accent)` with `3px` offset

## Image ratios

| Use | Ratio |
|---|---|
| Hero | 16:9 desktop, 4:5 mobile |
| Room card | 4:3 |
| Gallery tile | 1:1, 3:4, 4:3 mixed |
| Gallery tile | 21:9 for panoramic banners |
| Avatar | 1:1 |

## Motion

| Token | Value | Use |
|---|---|---|
| `--ease` | `cubic-bezier(.22,.61,.36,1)` | Default |
| `--dur-fast` | 150ms | Hover, color |
| `--dur-base` | 250ms | Buttons, menus |
| `--dur-slow` | 400ms | Modals, drawers |
| `--dur-reveal` | 800ms | Scroll fade-up (translateY 16px → 0) |
| Image hover zoom | 1.04 scale over 700ms | Room cards |
| Theme switch | `background-color, color, border-color 250ms` | Theme toggle |

Respect `prefers-reduced-motion`: disable zoom and reveal, keep opacity fades only.

## Z-index

| Layer | Value |
|---|---|
| Base | 0 |
| Sticky booking bar | 30 |
| Header | 40 |
| Dropdown | 50 |
| Drawer | 60 |
| Modal | 70 |
| Toast | 80 |
