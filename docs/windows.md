# Leshy on Windows

Tested on Windows 11 Pro x64 with Node 24.18.0, npm 11.16.0 and Electron 43.4.1.
The installed app includes the model and runs offline. Only developers need Node.

## Set up a checkout

Install [Git for Windows](https://gitforwindows.org/) and
[Node.js 24.18.0 x64](https://nodejs.org/dist/v24.18.0/node-v24.18.0-x64.msi).
Open a new PowerShell window after installing them. If you use an integrated
terminal, restart the editor too so it inherits the updated PATH.

```powershell
git --version
node --version
npm.cmd --version
git clone https://github.com/razorjack/leshy.git
Set-Location leshy
npm.cmd ci
npm.cmd run models:fetch
```

In an existing checkout, start with `npm.cmd ci` at the repository root.
`npm.cmd` and `npx.cmd` work even when PowerShell blocks `npm.ps1`. Leave the
execution policy alone. The local Vite Plus CLI and prebuilt native packages
come from npm. No global `vp`, WSL, Python or Visual Studio build tools were
needed for the tested x64 build.

The first setup needs network access for npm and the roughly 189 MB model from
Hugging Face. Electron and the packaging tools also download binaries on first
use. Keep `public\models` in place. If a download stops, rerun
`npm.cmd run models:fetch`. Completed files are reused. The desktop build checks
for the configured model and tokenizer files before packaging.

## Run and package

| PowerShell command         | Result                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `npm.cmd run dev`          | Development server with hot reload. Open the URL it prints.                              |
| `npm.cmd run desktop`      | Build and launch Electron from the checkout.                                             |
| `npm.cmd run desktop:pack` | Unpacked x64 app at `release\win-unpacked\Leshy.exe`. Keep the whole directory together. |
| `npm.cmd run desktop:dist` | Per-user NSIS installer at `release\Leshy Setup <version>.exe`.                          |

Run the setup executable to install under `%LOCALAPPDATA%\Programs\leshy`
and add a Start menu shortcut. Remove it through **Settings → Apps → Installed
apps**. The Linux-only `desktop:install` script is unnecessary on Windows.
Local builds are unsigned, so Windows may show an unknown publisher warning.

For the PWA, run `npm.cmd run build` followed by `npm.cmd run preview`.
Use the local URL in Edge or Chrome. Wait for the service worker to activate
and scrub a sample while online to cache the model before testing offline.
Web and desktop builds share `dist`. Rebuild the web version after a desktop
build to restore the service worker.

## Verify the build

```powershell
npm.cmd run check
npm.cmd run test
npm.cmd run spike
```

The spike uses native ONNX. To check the actual Windows renderer, run these
optional tests after `desktop:pack` or `desktop:dist`. They use a separate
Electron profile and check a JSON paste, names identifiable only by the model,
and a file with a Polish filename and CRLF line endings.

```powershell
npm.cmd install --no-save @playwright/test
$env:LESHY_EXECUTABLE = '.\release\win-unpacked\Leshy.exe'
try {
    npm.cmd run test:e2e
} finally {
    Remove-Item Env:\LESHY_EXECUTABLE
}

# Optional PWA test
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

## Windows specifics

- **A rebuild fails with a file in use.** Close the unpacked app before replacing
  `release\win-unpacked`. Stop the dev server and Electron before reinstalling
  dependencies with `npm.cmd ci`.
- **Electron fails to import BrowserWindow.** Some integrated terminals set
  `ELECTRON_RUN_AS_NODE`. Run
  `Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue` in that
  terminal and retry.
- **WebGPU appears available.** The worker deliberately uses threaded WebAssembly
  on Windows. A working GPU adapter still missed names in the Windows smoke test.
  See [ADR-0006](adr/0006-stack-toolchain.md).
- **Line endings matter.** Git checks out source and shell hooks with LF, even
  with `core.autocrlf=true`. For logs that must keep CRLF, use **Open file** and
  **Save** without editing the text. A browser text area normalizes line endings.
- **Shortcuts.** Ctrl+Shift+C copies the scrubbed output. Ctrl+Shift+X copies and
  clears the input on success. Alt reveals the Electron menu.
