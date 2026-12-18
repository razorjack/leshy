# Build and test Leshy

Follow [Run locally](../README.md#run-locally) to install the root package and
model. The app and Electron share this install. The [website](website.md) has
its own package and lockfile.

## Check a change

Run `npm run check` and `npm run test` from the repository root. The first
checks formatting, lint, Svelte, Node scripts and Electron types. The second runs
Vitest, including exact output fixtures. Neither needs model files. To apply
formatting and automatic lint fixes, run `npx vp check --fix` and review the diff.

For detection changes, run `npm run spike` and require `PASS`. It loads the real
model in Node, checks expected matches and preserved values, then tests the
scrubbed text, selected second passes and a long input across window boundaries.

| Question                                                   | Command                                    |
| ---------------------------------------------------------- | ------------------------------------------ |
| Do known sensitive fragments survive in the output?        | `node scripts/benchmark/release-probes.ts` |
| How much annotated text does the default pipeline replace? | `npm run benchmark`                        |
| How much do the rules catch on their own?                  | `npm run benchmark -- rules`               |

The [release review](evaluation/release-audit.md) explains the regression cases.
The [model comparison](evaluation/README.md) defines the benchmark metrics and
documents the calibration procedure. These scripts use core defaults. To test a
change in `leshy.config.ts`, run the app or pass the configuration to `resolveConfig`
in a test.

## Build a desktop app

`npm run desktop:build` verifies the model checksums, writes the desktop renderer
to `dist/` and compiles the main process to `electron/out/`. The following
commands include that build. Electron and the packaging tools may download
binaries on first use.

| Command                   | Result                                                                |
| ------------------------- | --------------------------------------------------------------------- |
| `npm run desktop`         | Launch the app from this checkout.                                    |
| `npm run desktop:pack`    | Write an unpacked application under `release/`.                       |
| `npm run desktop:dist`    | Build a macOS DMG, Linux AppImage or Windows NSIS installer.          |
| `npm run desktop:install` | Install the unpacked Linux build and a launcher for the current user. |

On Apple silicon, drag `release/mac-arm64/Leshy.app` to `/Applications`. A local
build doesn't include Developer ID signing or notarization. To build a Linux x64
AppImage from macOS, run `npm run desktop:build` followed by
`npx electron-builder --linux AppImage --x64`.

The [Linux installer](../scripts/linux-install.ts) uses `$XDG_DATA_HOME` or
`~/.local/share`. Run `node scripts/linux-install.ts --remove` to remove the app,
launcher and icon. For PowerShell and the per-user Windows installer, see
[Windows](windows.md).

If Electron reports that `BrowserWindow` isn't exported, check whether your
terminal set `ELECTRON_RUN_AS_NODE`. In a POSIX shell, run
`unset ELECTRON_RUN_AS_NODE` and try again.

## Build release installers

The [desktop workflow](../.github/workflows/release.yml) runs on version tags.
Use the label shown in desktop Settings. For example, package version `0.9.0`
uses tag `v0.9`, and `0.9.1` uses `v0.9.1`. Update the root package and
lockfile together with `npm version <version> --no-git-tag-version`.

The workflow checks the tag and runs the test suite before packaging the
Apple silicon DMG, Windows x64 NSIS installer and Linux x64 AppImage. Each
runner tests the unpacked application with Playwright and uploads its installer
as a workflow artifact for seven days. Publishing a GitHub release is separate.

## Test the renderer

The Node spike can't detect failures specific to a browser or Electron.
[Playwright](../e2e/smoke.spec.ts) exercises the actual renderer, including
model-only names, file reads and export behavior. Playwright is optional in
the root package. Run these commands in a POSIX shell.

```sh
npm install --no-save @playwright/test

# Chromium. Stop any old preview server on port 4173 first.
npx playwright install chromium
npm run test:e2e

# Electron from this checkout
npm run desktop:build
LESHY_EXECUTABLE=local npm run test:e2e
```

To test a package, replace `local` with the path to its executable. For a quick
check of the custom origin and model files, close any running instance and run
`LESHY_SMOKE=1 npm run desktop`. It prints a JSON report and exits without
testing inference. Check `crossOriginIsolated`, `workers`, `subtle` and the weight
size. Desktop inference uses WebAssembly regardless of `webgpu`.

## Manual checks

- **Offline web app.** Desktop and web builds overwrite the same `dist/`.
  Run `npm run build` and `npm run preview` to restore the web build. Wait for
  the service worker to control the page, scrub the example, then go offline,
  reload and scrub again. Check for model warnings. Test installation in a browser
  that supports it.
- **Editing and export.** Use synthetic input. Change a rule or open another file
  during a scan. Check that the previous output disappears and Copy and Save
  stay disabled until the new result is ready and reviewed. Check the actual
  clipboard and download. On Wayland, use a physical click or keystroke.
- **Display.** Check long wrapped lines, non-ASCII names and scrolling in both
  themes. Focus a replacement by keyboard and verify its original value.
  Check the scanning indicator with reduced motion enabled.
