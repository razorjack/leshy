# ADR-0006 · Application stack and toolchain

Accepted. [package.json](../../package.json) and the lockfile record versions.
See [development](../development.md) for build and test commands.

## Application

Leshy has one screen and no server-side processing. A Svelte 5 SPA with runes
builds to static files that both a web host and Electron can serve. Tailwind 4
uses the shared [theme tokens](0005-visual-identity.md). Generated shadcn-svelte
components live in [ui/](../../src/lib/components/ui/) with configuration in
[components.json](../../components.json).

Prefer platform APIs for hashing, workers, clipboard access and other browser
operations. Record the reason for each new dependency here. Keep Faker pinned
exactly because its data determines [replacement identity](0002-consistency-derivation.md).
The [Astro website](../website.md) installs separately so it can resolve its
own Vite and Playwright versions.

## Model runtime

Use `@huggingface/tokenizers` with the [vendored GLiNER engine](0001-pii-detection.md).
The standalone tokenizer reproduced the reference token IDs without adding a
second inference stack. The worker uses `onnxruntime-web`. Only development
scripts use `onnxruntime-node`.

Desktop and Windows browsers use WebAssembly. WebGPU initialized successfully
but missed model-only names on Windows 11 with Electron 43 and macOS with
Electron 44. The Node spike passed in both cases. WebAssembly found the names.
This choice affects inference only.

The [GLiNER backend](../../src/worker/glinerBackend.ts) checks that each new session
finds two synthetic names before using it. Other browsers try WebGPU with WASM
fallback, then retry with WASM alone on failure. If startup still fails, the
user must review the rules-only result. Run the [renderer tests](../development.md#test-the-renderer)
before changing provider selection.

Vite imports the WASM and module URLs from the local package. Prebundle the
worker dependencies in development so the first paste doesn't trigger a reload.
`vite-plugin-pwa` generates the service worker for web builds. The precache
limit is 40 MB per file to accommodate the runtime. [Model files](../architecture.md#hosting)
use a separate runtime cache.

The [demo backend](../../src/worker/demoBackend.ts) uses the WASM-only entry
point of the same ONNX runtime, with one thread so the static site needs no
cross-origin isolation headers. It checks one synthetic name at startup and
uses the same rules-only review flow on failure. The [site build](../website.md#browser-demo)
ships only this backend and skips the PWA plugin.

## Tooling constraints

- Use the local Vite Plus CLI. The root package aliases `vite` to
  `@voidzero-dev/vite-plus-core` and overrides transitive Vite resolution.
  `vp build` and `vp test` are built-ins. Use `npm run` for repository scripts.
- Node runs the TypeScript scripts directly. Use erasable syntax and explicit
  `.ts` imports. Keep the GLiNER word regex at module scope. Node's type
  stripper misparsed a regex class field followed by a generator method.
- Type-aware lint can't resolve named exports from generated Svelte barrels.
  `svelte-check` covers them. The `$lib` alias uses explicit paths because
  the lint pass ignores `baseUrl`.
- The staged hook checks individual files without `tsconfig.node.json`.
  Node entry points may need `/// <reference types="node" />` for that pass.
  `npm run check` checks the projects with their own configurations.
- Review `allowScripts` when adding a native dependency. Electron,
  `onnxruntime-node` and `protobufjs` have install scripts enabled.
  The unused `electron-winstaller` script stays disabled.
- The root package leaves Playwright optional. The root lint and TypeScript
  projects exclude its configuration and end-to-end tests. Run them explicitly
  to check renderer behavior.
