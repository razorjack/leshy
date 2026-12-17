# ADR-0007 · Serving the app from Electron

Accepted. See [desktop builds](../development.md#build-a-desktop-app) for
packaging commands and [Windows](../windows.md) for PowerShell instructions.

## Decision

Package the web app, runtime and model with Electron. The first launch works
offline and later launches don't depend on a browser retaining the model cache.
Chromium also gives all desktop builds a common worker and inference runtime.
The cost is a larger download than a system webview would require.

[The main process](../../electron/main.ts) registers `app` as a privileged
scheme before Electron is ready. It serves `dist/` at `app://leshy`. A stable,
secure origin supports module workers, same-origin model requests and persistent
preferences. A file URL complicates those requests and a loopback server would
require a listening port.

## Network and permissions

The renderer runs with context isolation and sandboxing enabled, Node integration
off, and no preload or application IPC bridge. The protocol handler checks the
host and resolved path before reading a file. It sets explicit MIME types,
including `application/wasm`, and isolation headers for threaded WebAssembly.

Keep the CSP header synchronized with [index.html](../../index.html).
In addition to `connect-src 'self'`, `lockDown` installs a session request
handler that cancels requests matching `*://*/*`. The shell denies new windows,
restricts navigation and grants only `clipboard-read` and
`clipboard-sanitized-write` permissions. Model files come from the bundle.

## Packaging

[The builder configuration](../../electron-builder.yml) includes `dist/`,
`electron/out/` and package metadata. Desktop mode omits the service worker.
Vite bundles renderer dependencies, so the package excludes `node_modules`
and skips native rebuilds. In particular, the Node benchmark runtime doesn't
belong in Electron. Disabling ASAR keeps the large weights directly readable.

- **Windows.** Keep `app.setAppUserModelId` equal to the builder's `appId` so
  the window groups with the installed shortcut.
- **Linux.** Keep `desktopName`, `syncDesktopName` and the launcher's
  `StartupWMClass` aligned for Wayland and X11. The unpacked app relies on
  unprivileged user namespaces because `chrome-sandbox` lacks the SUID bit.
  Host policy can restrict them. `appImage.executableArgs: []` removes the
  builder's unconditional `--no-sandbox` flag. AppRun may still add it when
  `unshare -Ur true` fails.
- **macOS.** Builds use the [compiled Icon Composer assets](0005-visual-identity.md#updating-the-mark).
  Local packaging doesn't include distribution signing or notarization.

## Window behavior

The header reserves space for native controls with `titlebar-area-*` CSS
variables. Buttons and open dialogs exclude draggable regions. On Windows and
Linux, Electron reads the page's `theme-color` to update window controls.
[Window placement](../../electron/window-state.ts) stores normal bounds and
maximized state in `userData/window-state.json`. A window that no longer
overlaps a display reopens centered.

[Menu items](../../electron/menu.ts) send keystrokes to the renderer so menu
and keyboard actions use the same [commands](../../src/lib/shortcuts.ts) and
export checks. `registerAccelerator: false` lets keys reach the page on
Windows and Linux. macOS sends unhandled shortcuts back to the menu, so the
page must consume every matched shortcut even when the command is disabled.

Desktop binds Open, Save and Settings in addition to the shared copy shortcuts.
Alt shows the menu on Windows and Linux. Reload and developer tools appear
only in unpackaged builds. The context menu supports ordinary editing and
copying a selection independently of the scrubbed-output commands.
