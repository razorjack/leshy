# ADR-0005: Visual identity — the watcher in the woods, boldness 5/10

Status: accepted

## Decision

Leshy is the Slavic forest spirit that watches everything that moves through its woods.
The identity is built on that single idea — **a calm, watchful presence** — expressed
through one signature move and a disciplined palette. Trust reads as restraint: a privacy
tool must feel inevitable, not decorated.

### The one signature move: the antlered watcher

The eye sits between two forked antlers and a pair of angular leaves. The shapes
are simple enough to read at toolbar and favicon sizes. The SVG master lives in
`assets/brand/watcher.svg`. The wordmark uses it as a mask so the theme controls the
color. The mark blinks slowly during detection unless the user prefers reduced motion.

### Palette

The editors use flat backgrounds so the colored highlights stand out. The controls and
borders use a subtle green tint. The full token sheet lives in
`src/tokens.css`, which the website also imports.

| Role              | Dark      | Light     |
| ----------------- | --------- | --------- |
| Background        | `#0c1112` | `#f3f6f5` |
| Editor            | `#131a1c` | `#ffffff` |
| Foreground        | `#e7efec` | `#172321` |
| Primary           | `#63e6b4` | `#087457` |
| Secondary         | `#19342e` | `#e5f4ed` |
| Highlight opacity | 16%       | 13%       |

### Type

The wordmark, headings, and controls use Archivo with a system sans serif fallback.
The editors use the system monospace stack. The textarea and highlight mirror must
use identical font metrics to keep wrapped text aligned.

### Replaced-token highlight

`<mark>` with moss-tint background (`--mark`), 1px dotted underline in `--mark-border`,
no color-only signalling (shape + tint), entity label on hover via tooltip. Legible in
both themes over mono text; never animated.

### Voice

When there are no replacements, the footer shows the tagline **"Nothing leaves the woods."**

## Alternatives rejected

- Bark/texture backgrounds, forest illustrations — pushes past 5/10 into theme-park.
- Displaying the eye per replaced token — turns the output pane into noise; the token
  highlight must recede so the _text_ stays readable.
- Neutral gray dark theme with green accents only — indistinguishable from every other
  developer tool; the tinted neutrals are the identity.

## Consequences

- All theming flows through the shadcn token names (`--primary`, `--mark`, …) mapped in
  `@theme inline`; components never hardcode color.
- The app serves Archivo locally. Its Latin and Latin Extended variable WOFF2 subsets
  total 68 KB. The SIL Open Font License ships in `public/archivo-OFL.txt`.
- `npm run icons` renders the SVG directly at each target size. It updates the PNGs in
  `assets/brand/`, `public/icons/`, and the Icon Composer source.
- `assets/macos/Leshy.icon` keeps the editable Icon Composer source with effects disabled
  on the flattened mark. `npm run icons:macos` uses Xcode 26 to regenerate the committed
  `Assets.car` and fallback `Icon.icns`; normal desktop builds reuse those files.
- Marks are tinted by entity group (identity, contact, location, network, secret, id) via
  `.mark-*` classes that override only `--mark-h`; lightness, chroma and alpha stay the
  theme's, so every mark recedes equally and only the hue says what kind of value it was.
  The mapping lives in `src/lib/marks.ts`.
