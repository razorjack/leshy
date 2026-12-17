# Maintaining leshy.razorjack.net

The [website](../website/) is a single static Astro page. It has its own
package and lockfile because the app overrides Vite with Vite Plus. You can
build the site from the committed screenshots without installing the app
or downloading a model.

## Run the site

From the repository root, install the site dependencies and start Astro.

```sh
npm --prefix website ci
npm --prefix website run dev
```

Open the URL Astro prints. Run `npm --prefix website run check` for Astro
types and Prettier, then `npm --prefix website run build` to check screenshots
and write `website/dist/`. Use `npm --prefix website run preview` to inspect it.
The root `npm run check` formats site TypeScript, CSS and JSON but skips site lint.

## Keep the page in sync

- Check [site copy](../website/src/components/) when shortcuts, installers,
  network access or local storage change. [site.ts](../website/src/data/site.ts)
  contains links, including the README's `#run-locally` heading.
- [Detection figures](../website/src/data/evaluation.ts) come from the GLiNER
  row in [scores.csv](evaluation/scores.csv) at build time. Changes to the
  engine don't update those measurements.
- The app and site import [tokens.css](../src/tokens.css) and
  [theme.ts](../src/lib/theme.ts). [Base.astro](../website/src/layouts/Base.astro)
  also reads the theme key before first paint. Test the switch with both sets
  of screenshots. The site uses the width axis of Archivo for headlines.
- [Mark.astro](../website/src/components/Mark.astro) repeats the shapes from
  [watcher.svg](../assets/brand/watcher.svg) to animate the eye. Update both
  copies if the mark changes.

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

Edit [documents.ts](../website/screenshots/documents.ts) for synthetic inputs
and [scenes.ts](../website/screenshots/scenes.ts) for window sizes and actions.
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
