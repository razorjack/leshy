# ADR-0007: Desktop shell (Electron)

Status: accepted

## Context

Running Leshy meant running `npm run preview` first. The app is local-first but not
launchable: it needs an origin that serves `dist/` with COOP/COEP so onnxruntime-web can
use worker threads, and a PWA install still depends on a host being reachable at least
once. A packaged desktop app removes the dev server without changing the app.

## Decision

- **Electron 44** (devDependency) wraps the unchanged SPA. The renderer is the same web
  app: no preload, no IPC, no Node, `contextIsolation` + `sandbox` on.
- **Custom `app://leshy` origin**, registered privileged (`standard`, `secure`,
  `supportFetchAPI`, `corsEnabled`, `stream`) and served by `protocol.handle` from
  `dist/`. The origin is stable across launches, so `localStorage` (theme, salt,
  detector overrides) survives restarts. `file://` was never an option: opaque origins
  break module workers and same-origin `fetch` of `/models/`.
- **Headers on every response**: COOP `same-origin`, COEP `require-corp`, CORP
  `same-origin`, and the same CSP `index.html` carries in its meta tag. Content types
  come from an explicit extension map so `.wasm` is served as `application/wasm`.
- **Invariant #1 is enforced, not just declared.** `webRequest.onBeforeRequest` cancels
  every `*://*/*` request, so the renderer has no route to the network even if the CSP
  were wrong. Permissions are denied except `clipboard-read` and
  `clipboard-sanitized-write`, window opening is denied, and navigation off `app://leshy`
  is blocked.
- **No service worker in the desktop build.** `vp build --mode desktop` drops `VitePWA` from the
  plugin list: precaching local files buys nothing and the update path cannot apply.
- **`asar: false`.** 180 MB of ONNX weights do not belong in an archive, and a local
  build gains nothing from one.
- **electron-builder** produces a Windows NSIS installer, a macOS `.dmg` and a Linux
  `AppImage`. The `--dir` build gives the unpacked application. On Linux,
  `npm run desktop:install` copies that tree under `$XDG_DATA_HOME` and registers a
  launcher entry, the counterpart of dragging `Leshy.app` into `/Applications`.
- The main process is TypeScript compiled by `tsc` (`tsconfig.electron.json`) into
  `electron/out/`. No bundler, no new toolchain; `npm run check` type-checks it.

## Verified

`LESHY_SMOKE=1` launches the shell, reports what the renderer got, and exits. From
source and from the packaged `.app`:

```
{"origin":"app://leshy","crossOriginIsolated":true,"webgpu":true,"workers":true,
 "subtle":true,"weights":{"bytes":172716978,"type":"application/octet-stream"}}
```

Cross-origin isolation does hold on a custom scheme, so ORT keeps its worker threads.
A full scrub driven through the packaged app returns the expected output: `"id":42`
preserved, email replaced under `.example`, name, phone, address and PESEL faked.

Sizes: `Leshy.app` 496 MB, `.dmg` 265 MB, Linux tree 532 MB, AppImage 274 MB. 220 MB of that is
`dist/`, dominated by the weights and the 26 MB ORT wasm.

On Linux (Fedora 44, KDE Plasma on Wayland, NVIDIA RTX 3070 Ti with the proprietary
driver) the shell runs natively on Wayland from source, from the `--dir` tree, from the
AppImage, and from the `desktop:install` copy. The smoke report matches macOS except for
`"webgpu":false`: Chromium exposes `navigator.gpu` but returns no adapter, so ORT drops
the WebGPU execution provider and runs threaded WASM. The `e2e/smoke.spec.ts` sample
scrubs in about 3 s from a cold start, and a 6.4 KB log in about 3.5 s. Chrome 152
running the PWA on the same machine has no adapter either and takes about 4.6 s for the
same log.

`--enable-unsafe-webgpu --enable-features=Vulkan` produces only a SwiftShader adapter,
because the GPU process sandbox cannot load the Vulkan drivers, on Wayland and on X11.
SwiftShader was 3 to 6 times slower than WASM, so the shell sets no GPU flags. Reaching
the real GPU would take `--disable-gpu-sandbox`.

## Gotchas

1. **First launch.** Electron can download its binary on first use, so
   `electron/dist` may still be absent after `npm ci`. To fetch it ahead of time,
   run `node node_modules/electron/install.js`.
2. **ESM main.** package.json is `"type": "module"`, so `electron/out/main.js` is ESM.
   `protocol.registerSchemesAsPrivileged` runs at module top level, which is still
   before `app.whenReady()`.
3. **`npmRebuild: false`** and an explicit `!node_modules/**/*` in `files`. Nothing in
   `dependencies` is needed at runtime (Vite bundles it all into `dist/`), and
   `onnxruntime-node` must never be rebuilt against the Electron ABI.
4. **The macOS bundle is only ad-hoc signed** (Electron's own linker signature, resources are
   not sealed). Fine for a locally built copy. Distribution needs a Developer ID plus a
   separate notarization step.
5. **Linux builds cross-compile from macOS.** `--linux dir` and `--linux AppImage --x64`
   both work without Docker; electron-builder downloads the Linux runtime and AppImage
   tooling on demand. Native Linux builds need nothing beyond `npm install`.
6. The CSP lives in two places now, `index.html` and `electron/main.ts`. Keep them
   identical.
7. **Linux window integration.** Electron takes the Wayland `app_id` (X11 `WM_CLASS`)
   from `desktopName` in package.json, and `syncDesktopName` gives the `.desktop` file
   and its `StartupWMClass` the same name. Without `desktopName`, electron-builder writes
   `StartupWMClass=Leshy` for a window whose `app_id` is `leshy`. Electron draws its
   default menu inside the window on Linux, so the window sets `autoHideMenuBar`; Alt
   still shows it.
8. **Sandbox on Linux.** electron-builder's default AppImage `Exec` line passes
   `--no-sandbox`. `appImage.executableArgs: []` removes it; AppRun still adds the flag
   itself when `unshare -Ur true` fails. The `--dir` tree and the `desktop:install` copy
   ship `chrome-sandbox` without the SUID bit, so the sandbox depends on unprivileged
   user namespaces. Fedora allows them; Ubuntu 24.04 and later restrict them through
   AppArmor.
9. **Wayland clipboard.** Chromium sets the clipboard selection only with the serial of
   a real key or pointer press. A click dispatched over CDP shows "Copied" without
   reaching the system clipboard, so Copy has to be checked by hand.
10. **`ELECTRON_RUN_AS_NODE`.** A terminal hosted inside an Electron app can export it.
    `electron .` then runs `main.js` as plain Node and fails with "does not provide an
    export named 'BrowserWindow'". Unset it before launching.
11. **Windows shell integration.** The per-user NSIS installer sets the shortcut's
    application ID from `appId`. Keep `app.setAppUserModelId` in sync for taskbar
    grouping. The builder derives the executable icon from the same PNG as Linux.
    Local Windows builds are unsigned. The unused Squirrel installer helper
    (`electron-winstaller`) has its install script disabled explicitly.
12. **Integrated title bar.** Electron draws the window controls over the desktop
    header. CSS uses the `titlebar-area-*` environment variables to reserve their
    space and keeps the header draggable except over buttons and open dialogs.
    On Windows and Linux, the shell follows the page's `theme-color` to match the
    controls to the selected theme without a preload script or IPC.
    On Linux, [Electron 44](https://releases.electronjs.org/pr/52461) draws the
    buttons using the system icon theme, with spacing and colors tuned for Breeze
    on KDE Plasma. It falls back to Chromium icons if the theme is unavailable.
    The desktop header omits the wordmark, because the window and the menu already
    name the app. A visually hidden `h1` keeps the document heading.
13. **Application menu without IPC** (`electron/menu.ts`). The renderer implements
    Open (Mod+O), Save Scrubbed (Mod+S), Settings (Mod+,), Copy Scrubbed and Copy and
    Clear in `src/lib/shortcuts.ts`. A menu item displays the accelerator and, when
    clicked, sends that keystroke to the page with `webContents.sendInputEvent`.
    The resulting input is trusted, so the file picker and the Clipboard API accept
    it. `registerAccelerator: false` lets the keystroke reach the page on Windows and
    Linux. macOS offers key equivalents to the page first and passes unhandled ones
    back to the menu, so the page consumes every matched shortcut, even a no-op, to
    avoid a loop. Bare Mod+O, Mod+S and Mod+, are bound only in the desktop build.
    Reload and DevTools appear only when `app.isPackaged` is false, because a reload
    discards the pasted text.
14. **Context menu.** Electron shows none by default. The shell builds Cut, Copy,
    Paste and Select All for editable fields, and Copy for selected text elsewhere.
15. **Window placement** (`electron/window-state.ts`) stores the normal bounds and the
    maximized flag in `userData/window-state.json` when the window closes. Only
    geometry is stored. A position that no longer overlaps a display keeps its size
    and is centered instead.
16. **Native-app styles.** `src/main.ts` adds a `desktop` class to the root element.
    Under it, only the editors and form fields select text and buttons keep the arrow
    cursor. Electron disables pinch-zoom by default; View menu zoom still works.

## Alternatives rejected

- **Deno desktop** (`deno desktop`, Deno 2.9, experimental). Its size advantage exists
  only with the system-webview backend (WKWebView on macOS, WebKitGTK on Linux), which
  puts the one subsystem that needed a spike harness onto engines ORT's WebGPU EP is not
  developed against. Its CEF backend removes that risk and is no smaller than Electron.
  It also serves from `http://127.0.0.1:<port>` with a port chosen per launch, so the
  origin, and with it every `localStorage` setting, changes on every start.
- **Tauri.** Smallest binary, same system-webview problem, and a Rust toolchain for a
  shell that serves static files.
- **Loopback HTTP server inside Electron.** Works, but opens a port and buys nothing over
  a custom scheme now that isolation is confirmed to hold on `app://`.
- **PWA install only.** Cheapest, but needs a reachable host to install and update from,
  and 180 MB in CacheStorage is evictable without `navigator.storage.persist()`.
