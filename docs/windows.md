# Leshy on Windows

For an installed copy, use the `Leshy-<tag>-windows-x64.exe` installer from
[GitHub releases](https://github.com/razorjack/leshy/releases/latest). It
installs for the current user under `%LOCALAPPDATA%\Programs\leshy` and adds
a Start menu shortcut. The model is included. You can run offline without
Node.js. Uninstall through **Settings → Apps → Installed apps**.

## Build from source on Windows x64

Install [Git for Windows](https://gitforwindows.org/) and
[Node.js 24.18.0 x64](https://nodejs.org/dist/v24.18.0/node-v24.18.0-x64.msi).
Open a new PowerShell window so it picks up the updated PATH. If you already
have a checkout, start at `npm.cmd ci` in the repository root.

```powershell
git clone https://github.com/razorjack/leshy.git
Set-Location leshy
npm.cmd ci
npm.cmd run models:fetch
npm.cmd run desktop
```

Use `npm.cmd` and `npx.cmd` if PowerShell blocks `npm.ps1`. You can leave the
execution policy unchanged. Setup downloads npm packages and about 189 MB of
model files. Electron and the packaging tools may fetch binaries on first use.
If the model download stops, rerun `npm.cmd run models:fetch`. It reuses files
in `public\models` that match their pinned checksums.

| Command                    | Result                                                                    |
| -------------------------- | ------------------------------------------------------------------------- |
| `npm.cmd run dev`          | Start the web development server.                                         |
| `npm.cmd run desktop:pack` | Build `release\win-unpacked\Leshy.exe`. Keep the directory together.      |
| `npm.cmd run desktop:dist` | Build `release\Leshy Setup <version>.exe`. Local installers are unsigned. |

The original Windows 11 Pro x64 build used Node 24.18.0, npm 11.16.0 and
Electron 43.4.1. It required no WSL, Python or Visual Studio build tools.
The [package](../package.json) now uses Electron 44.

## Check the renderer

Run `npm.cmd run check`, `npm.cmd run test` and `npm.cmd run spike` for the
[standard checks](development.md#check-a-change). The spike uses native ONNX.
Windows browsers and Electron use [WebAssembly](adr/0006-stack-toolchain.md#model-runtime)
because WebGPU could initialize and still miss names.

After `desktop:pack` or `desktop:dist`, run the optional Playwright tests in a
fresh PowerShell session. They use a separate profile and exercise the unpacked
application, including a file with a Polish filename and CRLF line endings.

```powershell
npm.cmd install --no-save @playwright/test
$env:LESHY_EXECUTABLE = '.\release\win-unpacked\Leshy.exe'
try {
    npm.cmd run test:e2e
} finally {
    Remove-Item Env:\LESHY_EXECUTABLE
}
```

With `LESHY_EXECUTABLE` unset, run `npx.cmd playwright install chromium` and
`npm.cmd run test:e2e` to check the web build. For a manual offline check,
run `npm.cmd run build` followed by `npm.cmd run preview` and follow the
[offline test](development.md#manual-checks). The desktop build overwrites
the same `dist` directory and omits the service worker.

## Troubleshooting

- **File in use.** Close the unpacked app before rebuilding. Stop Electron
  and the dev server before running `npm.cmd ci` again.
- **Missing `BrowserWindow` export.** Some integrated terminals set
  `ELECTRON_RUN_AS_NODE`. Run
  `Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue`
  in that terminal and retry.
- **Line endings changed.** Use **Open file** and **Save** without editing.
  The text area normalizes line endings. Git uses LF for source and hooks
  even with `core.autocrlf=true`.
- **Hidden menu.** Press `Alt` to show it. `Ctrl+Shift+C` copies scrubbed
  text and `Ctrl+Shift+X` also clears the input if the copy succeeds.
