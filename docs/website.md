# Maintaining leshy.razorjack.net

The [website](../website/) uses static Astro pages. It has its own
package and lockfile because the app overrides Vite with Vite Plus. You can
build the site using the committed screenshots. The embedded demo also needs
the root dependencies and a 9.67 MB model. The site build fetches the model
on the first run. It does not need the desktop model.

## Run the site

From the repository root, install the site dependencies and start Astro.

```sh
npm ci
npm --prefix website ci
npm --prefix website run dev
```

Open the URL Astro prints. Run `npm --prefix website run check` for Astro
types and Prettier, then `npm --prefix website run build` to check screenshots
and write `website/dist/`. Use `npm --prefix website run preview` to inspect it.
The root `npm run check` formats site TypeScript, CSS and JSON but skips site lint.

## Browser demo

**Try in browser** opens a same-origin iframe with the Svelte editor and
the synthetic payment failure log. Closing the dialog removes the iframe,
including its worker, settings and salt. The demo reads the site's theme.
It never registers a service worker or sends document content to a server.

Site development and production builds run `npm run demo:build` at the root.
Run it again after changing the app while Astro is running. Vite builds into
`website/public/demo/` without copying the app's public directory. The
[asset script](../scripts/demo-assets.ts) uses the pinned
[Newmean Small](https://huggingface.co/newmean-ai/pii-small) Q4 files in
`.benchmark/`, fetching missing files and checking the [SHA-256 hashes](evaluation/models.sha256).
The site includes the model [license](../website/public/licenses/newmean/LICENSE.txt)
and [notice](../website/public/licenses/newmean/NOTICE.txt).

The script gzips the model files and single-threaded WASM runtime into
`.bin` files. Serve those bytes as static data. The worker uses
`DecompressionStream` to inflate them. The 11 MB estimate includes compressed
HTML, CSS and JavaScript plus the font. Actual transfer depends on HTTP
compression and the browser cache.

After building, run `npm --prefix website run test:demo` with Playwright
Chromium installed. The [test](../website/test-demo.ts) serves the built
files from disk inside Chromium. It checks that demo requests start only on
click, estimates the download, runs a multi-window scan and simulates a failed
model download. Review the size shown in the hero when changing the bundle.

## Keep the page in sync

- Check [site copy](../website/src/components/) when shortcuts, installers,
  network access or local storage change. [site.ts](../website/src/data/site.ts)
  contains links, including the README's `#run-locally` heading.
- The [homepage and demo figures](../website/src/data/evaluation.ts) use the
  plain-text GLiNER and Newmean rows in the [worker results](evaluation/v2/application.csv).
  The [Edition 2 article](../website/src/pages/benchmarks.astro) compares 139
  unambiguous mentions across 96 pairs in the app. The default table and
  [model chart](../website/src/components/ModelMap.astro) compare 136 mentions
  across the 94 pairs every adapter completed. Both switch between raw and
  final predictions. Only the table offers entity and language breakdowns.
  These use all 96 pairs and exclude Privacy Filter, which failed on two.
  Latency and memory always use the full pipeline on the 188 common inputs.
  The [example explorer](../website/src/data/benchmark-examples.ts)
  checks the fixture order against the panel manifest and the archived
  coverage masks against the worker totals. Use the original model sizes
  from Edition 1 and the [Ryzen timings](evaluation/v2/timing.md) from Edition 2.
- Keep the [December 17 article](../website/src/pages/benchmarks/edition-1.astro)
  at `/benchmarks/edition-1/` with its original M1 Pro results and downloads.
  Before changing a benchmark page, verify the frozen evidence from the
  repository root with `node scripts/edition2/panel-export.ts --check`,
  `node scripts/edition2/application-export.ts` and `node scripts/edition2/timing-export.ts`.
  After building, run `npm --prefix website run test:benchmarks` to exercise
  both editions offline and compare the downloads with the versioned files.
  Before deployment, confirm that the repository revision linked from the
  article is public so readers can open the pinned methods and analysis.
- The app and site import [tokens.css](../src/tokens.css) and
  [theme.ts](../src/lib/theme.ts). [Base.astro](../website/src/layouts/Base.astro)
  also reads the theme key before first paint. Test the switch with both sets
  of screenshots. The site uses the width axis of Archivo for headlines.
- [Mark.astro](../website/src/components/Mark.astro) repeats the shapes from
  [watcher.svg](../assets/brand/watcher.svg) to animate the eye. Update both
  copies if the mark changes.

## Research articles

The [Research index](../website/src/pages/research/index.astro) lists the
working drafts in the order defined in [research.ts](../website/src/data/research.ts).
Each entry supplies the title, summary, reading time, evidence links and
revision history, newest first. The first revision in the list sets the
version, date and source commit shown on both pages.

The [article route](../website/src/pages/research/%5Bslug%5D.astro) renders
the selected [Markdown drafts](research/drafts/) and their local figures.
To add a paper, import it in the route, register its slug and add its
[illustration](../website/src/components/ResearchIllustration.astro).
The site uses the manuscript subtitle, replaces its status line and
resolves relative references against that paper’s pinned Git revision.
When revising an article, prepend its new revision and keep the previous
versions. Verify that the pinned commit
contains the exact manuscript and figures and is public before deploying.
A new website build includes the current Markdown. Review article changes
before any deployment, including unrelated site updates.

After a build, run `npm --prefix website run test:research` to check
navigation, section links, figures, themes and narrow layouts offline.
Publishing articles or previews requires separate approval.

## Refresh screenshots and examples

Capture requires macOS, the [root setup](../README.md#run-locally), the site
install above and Screen Recording permission for the terminal. In `website/`,
run `npx playwright install chromium` once for the social preview. Return to
the repository root for these commands.

```sh
npm run screenshots
npm run screenshots:check
```

The app briefly takes focus for each picture. Avoid typing during capture.
[The capture script](../website/screenshots/capture.ts) builds Electron in a
temporary directory, opens fresh profiles for both themes and uses a fixed
salt. It leaves the checkout's `dist/` and personal preferences alone.

Use `npm run screenshots -- --only scrub,table` to select scenes or
`npm run screenshots -- --only examples` for text alone. A partial run still
reads the examples and rebuilds the social image and contact sheet. Use
`npm run screenshots -- --out /tmp/shots` for a full capture in another directory.

Edit [demo.ts](../src/lib/demo.ts) for the shared payment log,
[documents.ts](../website/screenshots/documents.ts) for other synthetic inputs and [scenes.ts](../website/screenshots/scenes.ts) for window sizes and actions.
The manual redaction scene needs a codename the detectors miss. Replace
`hydra` if it starts matching. Place new scenes with `<Shot scene="…">`.

Review `test-results/website-screenshots.png` and the generated text before
committing. [The asset directory](../website/src/assets/screenshots/) contains
the 2x, 1x (`-small`) and phone (`-detail`) WebP images, `examples.json`,
`social.png` and the sizes and source hashes in `screenshots.json`. The build
fails for missing scene images. A changed source hash produces a warning
because even a comment can change the hash without changing the picture.

## Publishing

The [Website workflow](../.github/workflows/website.yml) runs manually from
**Actions → Website → Run workflow**. It checks and builds the site, then
deploys `website/dist/` to GitHub Pages. Pushing a commit doesn't deploy it.
Download links follow the latest GitHub release, so a new release alone
doesn't require rebuilding the site.

For a new deployment, select **GitHub Actions** in **Settings → Pages**, set
the custom domain to `leshy.razorjack.net` and point the `leshy` CNAME to
`razorjack.github.io`. Enable HTTPS once the certificate is ready. Check that
the latest release includes the DMG, EXE and AppImage linked from the page.
