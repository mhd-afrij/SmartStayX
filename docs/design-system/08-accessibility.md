# 08 · Accessibility & QA

## Contrast targets
- Body text ≥ 4.5 : 1. Large text (≥ 24px, or 18.5px bold) ≥ 3 : 1. UI borders and icons ≥ 3 : 1.
- All token pairs in `02-colors.md` are measured and pass AA. Re-test after changing any hex value.
- Text over photos: use `--scrim`, then verify against the brightest part of the image.

## Focus
- Visible 2px `--accent` outline with 3px offset on **every** interactive element.
- Never `outline: none` without a replacement.
- Skip-to-content link as the first focusable element.

## Motion
- Honor `prefers-reduced-motion`: no parallax, zoom, or auto-playing hero video. Offer a pause button for any video.
- No flashing content.

## Semantics
- One `<h1>` per page. Heading levels never skip.
- Booking form: real `<label>`s, `aria-live="polite"` for availability results, error summary at the top on failure.
- Date picker: fully keyboard operable, with `aria-label`s on prev/next controls.
- Images: meaningful `alt` for room photos ("King suite with sea-view balcony"). Decorative images use `alt=""`.
- Theme toggle: `aria-pressed` or an updating `aria-label`.

## Touch & responsive
- Tap targets ≥ 44×44px. Zoom must never be disabled.
- Support 200% text zoom without horizontal scrolling.

## QA checklist
- [ ] Both themes reviewed on every template
- [ ] No flash of wrong theme on load (hard refresh, throttled network)
- [ ] All text and UI pairs pass contrast
- [ ] Keyboard-only booking flow works end to end
- [ ] Screen reader announces the theme toggle state and form errors
- [ ] Fonts load with `swap` and fallback metrics don't cause layout shift
- [ ] Hero text readable on all hero images in both themes
- [ ] Reduced-motion mode verified
- [ ] Maps and embeds match the active theme
- [ ] Print stylesheet: light theme, no images behind text
