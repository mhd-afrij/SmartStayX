# 03 · Typography

## Font families

| Role | Font | Fallback stack | Weights |
|---|---|---|---|
| Display / Headings | **Cormorant Garamond** | `"Cormorant Garamond", "Playfair Display", Georgia, "Times New Roman", serif` | 400, 500, 600 |
| Body / UI | **Inter** | `Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | 400, 500, 600 |
| Accent (optional) | Cormorant Garamond *Italic* | same as display | 400i, 500i |

Google Fonts import:
```
https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@400;500;600&display=swap
```
Use `font-display: swap` and preload the two most-used weights.

> Cormorant is delicate at small sizes. **Never use it below 24px.** Use Inter for anything smaller.

## Type scale (desktop ≥ 1024px)

| Token | Size | Line height | Weight | Letter spacing | Font | Use |
|---|---|---|---|---|---|---|
| `display-xl` | 96px / 6rem | 1.0 | 400 | -0.02em | Serif | Home hero |
| `display-lg` | 72px / 4.5rem | 1.05 | 400 | -0.02em | Serif | Page hero |
| `h1` | 56px / 3.5rem | 1.1 | 400 | -0.015em | Serif | Page title |
| `h2` | 44px / 2.75rem | 1.15 | 400 | -0.01em | Serif | Section title |
| `h3` | 32px / 2rem | 1.25 | 500 | -0.005em | Serif | Card/room title |
| `h4` | 24px / 1.5rem | 1.3 | 500 | 0 | Serif | Sub-headings |
| `h5` | 18px / 1.125rem | 1.4 | 600 | 0 | Sans | Small headings |
| `body-lg` | 20px / 1.25rem | 1.65 | 400 | 0 | Sans | Intro paragraphs |
| `body` | 16px / 1rem | 1.7 | 400 | 0 | Sans | Default text |
| `body-sm` | 14px / 0.875rem | 1.6 | 400 | 0 | Sans | Captions, meta |
| `caption` | 12px / 0.75rem | 1.5 | 400 | 0.01em | Sans | Legal, footnotes |
| `eyebrow` | 12px / 0.75rem | 1.4 | 600 | 0.18em | Sans | UPPERCASE labels (gold) |
| `button` | 14px / 0.875rem | 1 | 500 | 0.06em | Sans | Buttons, uppercase optional |
| `price` | 28px / 1.75rem | 1.1 | 500 | 0 | Serif | Room rates |

## Responsive sizes

| Token | Mobile (<640) | Tablet (640–1023) | Desktop (≥1024) |
|---|---|---|---|
| `display-xl` | 48px | 72px | 96px |
| `display-lg` | 40px | 56px | 72px |
| `h1` | 36px | 44px | 56px |
| `h2` | 30px | 36px | 44px |
| `h3` | 26px | 28px | 32px |
| `h4` | 22px | 23px | 24px |
| `body-lg` | 18px | 19px | 20px |
| `body` | 16px | 16px | 16px |

Fluid alternative (CSS `clamp`):
```css
--fs-display-xl: clamp(3rem, 2rem + 5vw, 6rem);
--fs-h1: clamp(2.25rem, 1.6rem + 2.6vw, 3.5rem);
--fs-h2: clamp(1.875rem, 1.4rem + 1.8vw, 2.75rem);
```

## Reading rules
- Paragraph width: **60–72 characters** (`max-width: 65ch`).
- Body text color: `--text-muted` for long copy, `--text` for headlines and key facts.
- Left-align body copy. Center only headings and short taglines.
- Use sentence case. Eyebrows are uppercase with `0.18em` tracking.
- Numerals: use `font-variant-numeric: tabular-nums` for prices and dates.
- Dark mode: add `-webkit-font-smoothing: antialiased` and reduce body weight perception by keeping weight 400, never 300.

## Pairing example
```
EYEBROW (gold, 12px, uppercase)   THE SUITES
Heading (serif, 56px)             Rooms made for slow mornings
Body (sans, 18px, muted)          Each suite opens to the sea...
Button (sans, 14px)               VIEW ALL SUITES
```
