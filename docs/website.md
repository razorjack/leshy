# The website

Astro builds leshy.razorjack.net as a single static page. The site has its own package and
lockfile in `website/`, because the app's `package.json` overrides Vite with Vite Plus.

```sh
cd website
npm ci
npm run dev        # http://localhost:4321
npm run check      # Astro's type check and Prettier
npm run build      # checks the screenshots, then builds into website/dist
npm run preview    # serves the build
```

The root's `npm run check` formats the site's `.ts`, `.css` and `.json` files but does not lint
them, since it runs without the site's dependencies.

## What it shares with the app

- **Colors.** Both import [src/tokens.css](../src/tokens.css), including the highlight hues.
- **Themes.** The switch in the header runs the app's [theme code](../src/lib/theme.ts). It starts
  on the system's theme and changes the page and every screenshot together. An inline script in
  `Base.astro` sets the theme before the first paint and repeats the app's storage key.
- **The mark.** The logo uses `assets/brand/watcher.svg`. `Mark.astro` repeats its shapes as
  inline SVG so the eye can move. Update both if the drawing changes.
- **Detection figures.** The counts under "Check it before you copy" come from
  [scores.csv](evaluation/scores.csv) at build time.
- **Screenshots and text examples.** Both come from the real app, as described below.

Archivo is the app's typeface. The site loads the variable font with the width axis and sets
headlines at the narrowest width.

After a change to shortcuts, installers, network blocking or what the app stores, check the copy in
`website/src/components/`. Links are in [site.ts](../website/src/data/site.ts).

## Screenshots

```sh
npm run screenshots                      # every scene, both themes
npm run screenshots -- --only table      # some scenes
npm run screenshots -- --only examples   # just the text examples
npm run screenshots -- --out /tmp/shots  # somewhere else
npm run screenshots:check
```

Capture needs **macOS**, the root's and the site's `npm ci`, `npm run models:fetch`, and Screen
Recording permission for the terminal (System Settings → Privacy & Security). Chromium draws the
social preview: run `npx playwright install chromium` in `website/` once. A full run takes about 30
seconds. The app briefly comes to the front for each picture, so **don't type during capture**.

[capture.ts](../website/screenshots/capture.ts) builds the desktop app in a temporary folder and runs
it once per theme with a fresh profile, so it leaves `dist/` and your own Leshy settings alone. A
fixed salt keeps the fakes the same in both themes and across runs. Nothing is written to the site
until every scene has succeeded.

| Output in `website/src/assets/screenshots/` | Use                                                |
| ------------------------------------------- | -------------------------------------------------- |
| `<scene>-<theme>.webp`, `-small.webp`       | The window at 2x and 1x                            |
| `<scene>-<theme>-detail.webp`               | The close-up that phones show instead              |
| `examples.json`                             | Scrubbed text read back from the app's two panes   |
| `social.png`                                | The link preview, from `social.html`               |
| `screenshots.json`                          | Sizes, and a hash of the sources behind each entry |

Look a run over in `test-results/website-screenshots.png` before committing it.

- The scrubbed text is in [documents.ts](../website/screenshots/documents.ts). Use invented people
  and reserved or published test numbers. The model decides what is replaced, so read the output
  after an edit.
- [scenes.ts](../website/screenshots/scenes.ts) brings up each state and sets its window size. For a
  new scene, add it there and place it with `<Shot scene="…">`.
- The codename in the **redact** scene has to be a word Leshy misses. If a detection change starts to
  catch `hydra`, choose another one.

`npm run screenshots:check` also runs before each site build. It fails if a picture is missing. If
the app's sources changed since the capture it only warns, because a source change may not be
visible.

## Publishing

[The website workflow](../.github/workflows/website.yml) builds the page and deploys it to GitHub
Pages. It runs only by hand, from **Actions → Website → Run workflow**, so a push cannot put the page
ahead of the released app.

Before the first deployment:

1. In the repository's **Settings → Pages**, set the source to **GitHub Actions** and the custom
   domain to `leshy.razorjack.net`.
2. At the DNS provider, add a `CNAME` record for `leshy` that points to `razorjack.github.io`.
3. Turn on **Enforce HTTPS** once GitHub has the certificate.
4. Publish a release with the `.dmg`, `.exe` and `.AppImage` files. The download buttons open the
   latest release, which is an empty page until one exists.

A new app version needs no site rebuild.
