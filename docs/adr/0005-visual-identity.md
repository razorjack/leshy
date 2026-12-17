# ADR-0005 · The wordmark and editor highlights

Accepted.

## Decision

Use flat editor backgrounds and reserve most color for replacements. Readers
need to compare two versions of the same text, sometimes across hundreds of
lines. Keep individual highlights still and put the scanning animation in the
web header.

The [watcher](../../assets/brand/watcher.svg) takes its name from Leshy, a
forest spirit in Slavic folklore. The eye, forked antlers and leaves form a
single mark that also fits a favicon. The [web wordmark](../../src/lib/components/Wordmark.svelte)
uses the SVG as a mask and blinks during a scan unless the user prefers reduced
motion. The desktop window already names the app, so its heading is visually
hidden. The footer shows “Nothing leaves the woods.” when there are no replacements.

## Editor constraints

- The app and [website](../website.md) share [theme tokens](../../src/tokens.css).
  Use the tokens for component colors. When changing the background, check
  [browser theme colors](../../src/lib/theme.ts) and [desktop controls](../../electron/main.ts).
- [Entity groups](../../src/lib/marks.ts) select the highlight hue. Each theme
  controls lightness, chroma and opacity. Unknown types use `other`. Compose
  the color in `@theme inline` so each mark can override the hue.
- Each [replacement](../../src/lib/components/TokenMark.svelte) also has a
  dotted underline. Hover or keyboard focus reveals its label and original value.
  Extra whitespace between inline elements would appear in the output.
- The textarea and its highlight layer need identical monospace metrics, padding
  and wrapping. The app uses locally bundled Archivo for headings and controls.
  Keep the [font license](../../public/archivo-OFL.txt) with the app.

## Updating the mark

Edit the SVG and its inline copy in [Mark.astro](../../website/src/components/Mark.astro).
Run `npm run icons` to render the brand PNGs, public icons and Icon Composer
source image. For macOS, `assets/macos/Leshy.icon` is the editable source.
Use Xcode 26 and `npm run icons:macos` to regenerate the committed `Assets.car`
and `Icon.icns`. Normal desktop builds reuse those files.
