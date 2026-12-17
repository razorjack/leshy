<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/leshy-mark-dark-1024.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/leshy-mark-light-1024.png">
    <img src="assets/brand/leshy-mark-light-1024.png" alt="Leshy antlered watcher mark" width="180">
  </picture>
</p>

<h1 align="center">Leshy</h1>

<p align="center"><strong>Nothing leaves the woods.</strong></p>

<p align="center">Clean sensitive data out of debugging output without sending it anywhere.</p>

![The Leshy desktop app replacing a name, address and phone number that repeat across an order event, including inside a note, with the same fake each time, split diagonally between the light and dark themes](assets/screenshots/leshy-scrubbing-demo.png)

Leshy is a local privacy tool for developers who want to share logs, JSON, Ruby inspects,
stack traces, or other production output with an LLM. Paste the original text, review the
clean result, and copy it out.

Names, email addresses, phone numbers, street addresses, organizations, birth dates,
national ids, payment cards, IBANs, IP addresses, API keys, and other sensitive values are
replaced with realistic fakes. Formatting stays intact, and repeated values receive the
same replacement, so the result remains useful for debugging. The mapping depends on a
random salt created on first run, so other people cannot test guesses against your output.

## Nothing leaves the woods

All processing happens on your computer. Leshy has no server, cloud API, telemetry, or
account. Pasted text is never persisted. The PWA works offline after its first model
download, while the desktop app includes the model in its bundle.

Always review the result before sharing it. Automated detection reduces risk, but cannot
guarantee that every possible secret or piece of personal information will be found.

When long numbers, random-looking tokens, written-out email addresses or possible birth
dates stay in the text, Leshy lists them above the result. Click one to redact it, or mark
the list as reviewed. Copy and Save wait until you do either.

If you spot another miss, select it in **Original** and choose **Redact all matches**.
This replaces every exact occurrence, including text inside a larger value. Click a
highlighted replacement to keep its original instead. Clear the input, open a new
file or paste over the whole document to reset these choices. Save uses a neutral
filename such as `scrubbed.log` so the original filename stays private.

## How Leshy finds PII

Health, gender, religion, salary and similar fields are left alone by default, because they
are often the values being debugged. Turn their detectors on in the settings when needed.

Leshy combines three kinds of detection:

1. **Structural checks** recognize formats such as email, phone, IBAN, PESEL, payment card,
   IP, JWT, API key, and UUID. Checksums validate formats where possible.
2. **Key context** recognizes sensitive values under keys such as `full_name`, `email`, or
   `address`, even when the surrounding text is not valid JSON. Leshy also uses
   field names in arrays, common CSV and SQL layouts, and embedded log messages
   to find values such as patient IDs, bank account numbers and device identifiers.
   National ids and local field names come in country packs: Brazil, Canada, France,
   Germany, India, Italy, the Netherlands, Poland, Spain, Sweden, the United Kingdom and
   the United States. All of them are on until you narrow the list in the settings.
3. **Local language model** finds names, organizations, and free-form addresses that do not
   have a reliable fixed pattern.

The language model is [`knowledgator/gliner-x-small`](https://huggingface.co/knowledgator/gliner-x-small),
a GLiNER zero-shot named-entity recognition model with an mT5-small encoder. Its quantized
ONNX weights are 172.7 MB, and the complete model download is about 189 MB including the
tokenizer. One model pass handles all semantic labels. It loads once in a Web Worker.
Desktop builds and Windows browsers use WebAssembly. Other browsers try WebGPU
and fall back to WebAssembly. Leshy checks inference with synthetic names before
using a model session. If the model fails to load or pass the check, review the
rules-only result before enabling Copy or Save.

The [model evaluation](docs/evaluation/README.md) compares four local models on English,
Polish and German debugging examples. It includes coverage, false positives and
remaining misses. Add structural detectors, GLiNER labels or per-detector thresholds
through `leshy.config.ts`.

## Run locally

Install Git and Node.js (the project uses 24.18.0). Run these commands once from the
repository root for both the web and desktop apps. In Windows PowerShell, use
`npm.cmd` in place of `npm` to avoid script execution policy issues.

```
npm ci
npm run models:fetch   # one-time model download, about 189 MB
```

Run `npm run dev` for the web app. For the installable PWA, run `npm run build` and
then `npm run preview`.

**Windows** · [Setup, installer, tests and troubleshooting](docs/windows.md)

### Desktop app

```
npm run desktop          # build the shell and launch it
npm run desktop:pack     # unpacked application under release/
npm run desktop:install  # Linux: install for the current user, with a launcher entry
npm run desktop:dist     # Windows .exe installer, macOS .dmg or Linux .AppImage
```

On Windows x64, launch `release\win-unpacked\Leshy.exe` directly or run
`release\Leshy Setup <version>.exe` to install for the current user.
On Apple silicon, drag `release/mac-arm64/Leshy.app` to `/Applications`.
`node scripts/linux-install.ts --remove` uninstalls the Linux copy. Linux builds also
cross-compile from macOS: `npx electron-builder --linux AppImage --x64`.
See [docs/adr/0007](docs/adr/0007-desktop-shell.md).

## Development

- `npm run check` / `npm run test` – quality checks
- `npm run spike` – full detection-pipeline validation against golden samples
- `node scripts/benchmark/release-probes.ts` – [release regressions](docs/evaluation/release-audit.md) with rules alone and with the local model
- `npm run benchmark` – evaluate the default pipeline on 1,920 synthetic documents

[AGENTS.md](AGENTS.md) (operating manual) · [docs/architecture.md](docs/architecture.md) ·
[docs/adr/](docs/adr/) (decisions) ·
[docs/website.md](docs/website.md) · [docs/implementation-plan.md](docs/implementation-plan.md).
