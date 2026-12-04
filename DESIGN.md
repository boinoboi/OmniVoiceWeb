# Design: OmniVoice Web (Swiss, mobile-first)

Mode: Operate. World: International Typographic Style. Structure from whitespace, a strict grid and 1px hairline rules. No shadows, gradients, glows, pills or rounded cards; radius 0.

## Tokens
- Light (default): bg #fff, fg #111, grey #5f5f5f, rule #d6d6d6. Dark (prefers-color-scheme): bg #0c0c0c, fg #f2f2f2, grey #a3a3a3, rule #333.
- One accent, Swiss red: fill #e3000f (white text 5.3:1), text/focus ink #c8000d light / #ff5a63 dark. Used only for: primary button, active-tab marker, progress line, checkbox fill, focus ring, errors.
- Type: IBM Plex Sans (variable, latin, self-hosted) + IBM Plex Sans Devanagari 400/600, fallbacks Helvetica Neue, Arial, Noto Sans, system-ui. Tabular figures on. Scale: 12 micro (uppercase, +0.1em, 700), 14 small, 16 body, 18 lead, 20-22 field, 32-56 display (700, -0.025em). Font payload ~200 KB, precached via workbox woff2 glob.
- Spacing: 20px gutter (48 at >=768), 56px between sections, 16px/20px inside. Tap targets >=44px (primary 56).

## Layout
- <768: single column, fixed bottom tab bar (6 text tabs, 56px, safe-area), sticky "Speak" action above it.
- >=768: left text nav 224px with numbered items (01 Speak ...), content max 880px.
- >=1100: sections become label column (200px) + content column; tables and definition lists with hairlines.

## Components
- Section: 1px fg top rule, micro-label heading, optional status text (no badge chrome).
- Buttons: 1px outline, invert on hover; primary solid red. Chips: underlined text ("Try:" row).
- Segmented: 1px box, active = inverted block. Progress: 2px line. Disclosure: hairline rows with +/-.
- Notices: top hairline, no fill; errors in accent ink.

## Rules
Offline is neutral, never red. Keep strings as JSX literals for i18n. Logical CSS properties only. Reduced-motion removes transitions.
