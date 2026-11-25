# 07 · CSS Tokens (copy-paste)

Save as `tokens.css` and import it before any other stylesheet.

```css
/* ============ Base (theme-independent) ============ */
:root {
  /* Fonts */
  --font-display: "Cormorant Garamond", "Playfair Display", Georgia, "Times New Roman", serif;
  --font-body: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;

  /* Fluid type */
  --fs-display-xl: clamp(3rem, 2rem + 5vw, 6rem);
  --fs-display-lg: clamp(2.5rem, 1.7rem + 4vw, 4.5rem);
  --fs-h1: clamp(2.25rem, 1.6rem + 2.6vw, 3.5rem);
  --fs-h2: clamp(1.875rem, 1.4rem + 1.8vw, 2.75rem);
  --fs-h3: clamp(1.625rem, 1.4rem + 0.7vw, 2rem);
  --fs-h4: clamp(1.375rem, 1.3rem + 0.2vw, 1.5rem);
  --fs-h5: 1.125rem;
  --fs-body-lg: clamp(1.125rem, 1.08rem + 0.2vw, 1.25rem);
  --fs-body: 1rem;
  --fs-body-sm: 0.875rem;
  --fs-caption: 0.75rem;
  --fs-eyebrow: 0.75rem;
  --fs-button: 0.875rem;
  --fs-price: 1.75rem;

  --lh-tight: 1.1;
  --lh-heading: 1.2;
  --lh-body: 1.7;
  --ls-display: -0.02em;
  --ls-eyebrow: 0.18em;
  --ls-button: 0.06em;

  /* Spacing */
  --space-1: 4px;  --space-2: 8px;   --space-3: 12px;  --space-4: 16px;
  --space-5: 24px; --space-6: 32px;  --space-7: 48px;  --space-8: 64px;
  --space-9: 96px; --space-10: 128px; --space-11: 160px;

  /* Layout */
  --container: 1280px;
  --container-wide: 1440px;
  --container-narrow: 800px;
  --container-text: 65ch;

  /* Radius */
  --radius-xs: 2px; --radius-sm: 4px; --radius-md: 8px; --radius-lg: 16px; --radius-pill: 999px;

  /* Motion */
  --ease: cubic-bezier(.22, .61, .36, 1);
  --dur-fast: 150ms; --dur-base: 250ms; --dur-slow: 400ms; --dur-reveal: 800ms;

  /* Z-index */
  --z-sticky: 30; --z-header: 40; --z-dropdown: 50; --z-drawer: 60; --z-modal: 70; --z-toast: 80;
}

/* ============ Light theme ============ */
:root,
:root[data-theme="light"] {
  color-scheme: light;
  --bg: #FAF9F5;
  --bg-subtle: #F5F3EC;
  --surface: #F0EEE6;
  --surface-raised: #FFFFFF;
  --border: #E3DFD3;
  --border-strong: #CFCABB;
  --text: #1F1E1D;
  --text-muted: #5E5D59;
  --text-subtle: #6F6D66;
  --accent: #B5553A;
  --accent-hover: #9C4630;
  --accent-soft: #F3E2DB;
  --on-accent: #FFFFFF;
  --gold: #7A5F26;
  --gold-soft: #EFE6D2;
  --success: #3F6B4A;
  --warning: #8A6414;
  --danger: #A63D2F;
  --info: #3A5F7D;
  --overlay: rgba(31, 30, 29, .55);
  --scrim: linear-gradient(to top, rgba(20,19,18,.65), rgba(20,19,18,0));
  --shadow-sm: 0 1px 2px rgba(31,30,29,.06);
  --shadow-md: 0 8px 24px rgba(31,30,29,.08);
  --shadow-lg: 0 24px 60px rgba(31,30,29,.12);
  --img-filter: none;
}

/* ============ Dark theme ============ */
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #1A1917;
  --bg-subtle: #1F1E1C;
  --surface: #232220;
  --surface-raised: #2D2B28;
  --border: #3A3835;
  --border-strong: #524F4A;
  --text: #F5F3EC;
  --text-muted: #B5B1A6;
  --text-subtle: #8F8B82;
  --accent: #E08A6B;
  --accent-hover: #EBA085;
  --accent-soft: #3A2A24;
  --on-accent: #1A1917;
  --gold: #D4B070;
  --gold-soft: #332C1E;
  --success: #7FB88D;
  --warning: #E0B35A;
  --danger: #E8806F;
  --info: #7FA9CC;
  --overlay: rgba(0, 0, 0, .65);
  --scrim: linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,0));
  --shadow-sm: none;
  --shadow-md: 0 8px 24px rgba(0,0,0,.35);
  --shadow-lg: 0 24px 60px rgba(0,0,0,.5);
  --img-filter: brightness(.9) contrast(1.05);
}

/* ============ Base styles ============ */
html { background: var(--bg); color: var(--text); }
body {
  font-family: var(--font-body);
  font-size: var(--fs-body);
  line-height: var(--lh-body);
  -webkit-font-smoothing: antialiased;
}
h1, h2, h3, h4 { font-family: var(--font-display); font-weight: 400; line-height: var(--lh-heading); color: var(--text); text-wrap: balance; }
h1 { font-size: var(--fs-h1); letter-spacing: -0.015em; }
h2 { font-size: var(--fs-h2); letter-spacing: -0.01em; }
h3 { font-size: var(--fs-h3); font-weight: 500; }
h4 { font-size: var(--fs-h4); font-weight: 500; }
p  { color: var(--text-muted); max-width: var(--container-text); }
a  { color: var(--accent); text-underline-offset: 3px; }
a:hover { color: var(--accent-hover); }
img { filter: var(--img-filter); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

.eyebrow {
  font-size: var(--fs-eyebrow); font-weight: 600;
  letter-spacing: var(--ls-eyebrow); text-transform: uppercase; color: var(--gold);
}
.btn-primary {
  background: var(--accent); color: var(--on-accent);
  height: 48px; padding: 0 28px; border: 0; border-radius: var(--radius-sm);
  font: 500 var(--fs-button)/1 var(--font-body); letter-spacing: var(--ls-button);
  transition: background var(--dur-base) var(--ease);
}
.btn-primary:hover { background: var(--accent-hover); }

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition-duration: .01ms !important; }
}
```

## Tailwind mapping (optional)
```js
// tailwind.config.js
theme: { extend: {
  colors: {
    bg: 'var(--bg)', surface: 'var(--surface)', border: 'var(--border)',
    text: 'var(--text)', muted: 'var(--text-muted)',
    accent: 'var(--accent)', gold: 'var(--gold)',
  },
  fontFamily: { display: 'var(--font-display)', body: 'var(--font-body)' },
}}
// with: darkMode: ['selector', '[data-theme="dark"]']
```
