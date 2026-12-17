# How Leshy scrubs a document

The web and desktop apps use the same Svelte interface and module Web Worker.
The worker owns model loading and runs the TypeScript engine. The engine accepts
a string, a resolved configuration and an optional inference function, so Node
can run the same logic against fixtures without a browser.

## From input to result

1. [Session](../src/state/session.svelte.ts) reads a file as text or receives
   text from the editor. It starts a scan immediately for a paste or file and
   waits 150 ms after typing. The first nonblank input starts the worker.
2. [ScrubWorker](../src/worker/client.ts) sends the input and serializable
   overrides. Both the settings dialog and the [worker](../src/worker/detect.worker.ts)
   import [leshy.config.ts](../leshy.config.ts) directly. Functions stay in the
   bundles. The worker [resolves](../src/core/config.ts) detector switches,
   countries, custom patterns, salt and document-specific corrections for each job.
3. [`detect`](../src/core/engine.ts) collects candidate spans. Each [`Span`](../src/core/types.ts)
   identifies a slice of the original string and the detector that found it.
   The [resolver](../src/core/detect/resolve.ts) returns ordered, disjoint spans
   after filtering, preservation, overlap handling and repeat matching.
   Explicit redactions apply last.
4. [`scrub`](../src/core/engine.ts) generates a replacement for each span and
   copies intervening text unchanged. It returns the output, replacements with
   both source and output offsets, and [suspicious values](../src/core/leftovers.ts)
   that remain in the text.
5. The [input and output views](../src/lib/segments.ts) use the two sets of
   offsets to highlight the same change even when its length differs. The
   [export commands](../src/lib/commands.svelte.ts) use the output string directly.

## Where matches come from

| Evidence                  | Code                                                   | Example                                                |
| ------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Text shape and validation | [Structural scan](../src/core/detect/structural.ts)    | A card number passes Luhn.                             |
| Field name                | [Key scanner](../src/core/detect/keyContext.ts)        | `dob` identifies a date in a log.                      |
| Record layout             | [Record scanners](../src/core/detect/records/index.ts) | A CSV header or SQL column names a value by position.  |
| Encoded or nested content | [Embedded scan](../src/core/detect/embedded.ts)        | A decoded email maps back to its escaped source range. |
| Surrounding language      | [Semantic scan](../src/core/detect/semantic/detect.ts) | A name appears in an exception message.                |

Record and embedded scans supply evidence to the same rules. They don't
introduce additional precedence tiers. See [detection](adr/0001-pii-detection.md),
[format handling](adr/0003-format-handling.md) and [overlap resolution](adr/0004-preserve-vs-redact.md).
To add a rule, start with the [detector guide](detectors.md).

## Worker lifetime and cancellation

The [protocol](../src/worker/protocol.ts) uses request IDs for `warmup` and
`scrub`. The worker shares one model initialization promise. It checks inference
on synthetic names before accepting a session. If initialization fails, the
worker returns a rules-only result with a warning and retries initialization on
the next model-enabled scan. A failed scrub returns an error.

Only one job can use the ONNX session at a time. The worker retains the newest
queued job. Between model windows it reports progress and yields to receive
messages, so it can abandon a superseded scan.

The [GLiNER model pass](../src/core/detect/semantic/detect.ts) groups long log lines
that differ only in digit runs and maps predictions back to each occurrence.
It caches predictions in memory by window text, label list and threshold.
Changing a manual correction can reuse those predictions. A completed scan
discards unused windows. Clearing the editor sends `forget` to clear the cache
and pending job. The [website demo](website.md#browser-demo) runs Newmean
Small without a prediction cache and keeps its settings in memory.

## What can be exported or stored

Changing the document, settings or exceptions invalidates the displayed result
and review immediately. A revision counter prevents late file reads, worker
responses and clipboard completions from replacing or clearing newer input.

`session.canExport` requires a completed, nonempty result for the current input.
Leftovers or an unexpected model fallback require review. Deliberately disabling
the model displays a status message without requiring review by itself.

Documents, replacement mappings and manual corrections stay in memory.
[Settings](../src/lib/components/SettingsDialog.svelte) stores preferences,
custom patterns and the [salt](adr/0002-consistency-derivation.md) in
`leshy-settings`. [Theme](../src/lib/theme.ts) uses `leshy-theme`. Electron
also saves window placement. The app writes to the clipboard or creates a
download only on request.

## Hosting

Serve `dist/` at the origin root over HTTPS. For local development, use localhost.
Multithreaded WebAssembly requires these response headers.
[The Vite configuration](../vite.config.ts) sets them for dev and preview.

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Keep the production [content security policy](../index.html) with
`connect-src 'self'` and `wasm-unsafe-eval` for inference. Mirror it in the
response headers. Only development relaxes the connection policy for hot reload.

[Model setup](../scripts/fetch-model.ts) downloads pinned files to
`public/models/`. Vite copies them to `dist/models/`. The service worker
precaches the app and ONNX runtime, then caches `/models/` on demand. A browser
can evict these files. The [desktop shell](adr/0007-desktop-shell.md) serves
the bundle from `app://leshy` without a service worker.

For build and renderer details, see [the toolchain decision](adr/0006-stack-toolchain.md)
and [development guide](development.md). [Visual identity](adr/0005-visual-identity.md)
covers the shared app and website styles.
