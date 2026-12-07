# 06 · Light / Dark Theming

## Strategy
1. Default to the **system preference** (`prefers-color-scheme`).
2. A manual toggle overrides it and stores `light` or `dark` in `localStorage` under `theme`.
3. Themes are applied via `data-theme="light|dark"` on `<html>`.
4. A tiny inline script runs in `<head>` **before paint** to prevent a flash of wrong theme.

## No-flash script (place in `<head>`)
```html
<script>
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = saved || system;
  } catch (e) {}
})();
</script>
```

## Toggle logic
```js
const root = document.documentElement;
function setTheme(t) {
  root.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch (e) {}
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', t === 'dark' ? '#1A1917' : '#FAF9F5');
}
toggleBtn.addEventListener('click', () =>
  setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
```
Also follow live system changes if the user has not chosen manually:
```js
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  if (!localStorage.getItem('theme')) setTheme(e.matches ? 'dark' : 'light');
});
```

## Required `<head>` tags
```html
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FAF9F5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1A1917" media="(prefers-color-scheme: dark)">
```

## Toggle button spec
- 40×40px, icon-only (sun in dark mode, moon in light mode), `aria-label="Switch to dark theme"` (updates with state).
- Icon cross-fades and rotates 90° over 250ms.
- Offer a 3-state option (Light / Dark / System) in the footer or settings.

## What changes between themes

| Aspect | Light | Dark |
|---|---|---|
| Surfaces | Brighter = higher | Lighter = higher (elevation by tone) |
| Shadows | Soft drop shadows | Mostly none, use borders |
| Accent | Deeper clay `#B5553A` | Lighter clay `#E08A6B` |
| Gold | Deep brass `#7A5F26` | Bright brass `#D4B070` |
| Borders | Warm beige | Warm charcoal |
| Images | Normal | `filter: brightness(.9) contrast(1.05)` |
| Logo | Dark wordmark | Light wordmark (swap SVG fill via `currentColor`) |

## Images and media
- Hero images keep the same scrim. Dark mode uses the stronger scrim from `02-colors.md`.
- Avoid images with white or transparent backgrounds. Use real photos or SVGs with `currentColor`.
- Maps: use a light map style in light mode and a dark style in dark mode (Mapbox/Google style switch).
- Provide `<picture>` sources if artwork differs per theme.

## Transition
```css
html { transition: background-color .25s ease, color .25s ease; }
*, *::before, *::after { transition-property: background-color, border-color, color, fill, stroke; transition-duration: .25s; }
```
Disable the transition for the first paint and for `prefers-reduced-motion`.

## Rules
- Components use **semantic tokens only**, never `#hex` in component CSS.
- Test every page in both themes before release.
- Don't invert colors automatically (`filter: invert`). Use the defined dark palette.
- Never rely on theme alone to convey meaning (add icons or text for status).
