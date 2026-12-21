# Working on Leshy

Leshy replaces sensitive values in debugging text locally. The Svelte web app
and Electron share a worker and a pure TypeScript engine. See the [README](README.md)
for the user workflow and [architecture](docs/architecture.md) for the path from
input to export. Follow the [accepted decisions](docs/adr/) when making changes.

## Invariants

1. **Privacy.** Never send document content over the network or persist it,
   its replacement map or manual corrections. Use synthetic fixtures. Keep
   model requests same-origin, production `connect-src 'self'` and the desktop
   network block. No telemetry or remote inference.
2. **Recall.** Prefer redaction when uncertain. A validated PESEL under `id`
   still changes. Mark plausibility checks `heuristic: true`. Follow the
   [precedence rules](docs/adr/0004-preserve-vs-redact.md) and test neighboring
   text that should survive.
3. **Determinism.** Derive replacements from the input and salt. Never store
   a reversible mapping. Keep Faker pinned exactly and flag any change that
   alters [existing mappings](docs/adr/0002-consistency-derivation.md).
4. **Fidelity.** Copy every byte outside [replacement spans](docs/adr/0003-format-handling.md)
   unchanged. Keep input and output offsets separate.
5. **Export.** Only the current revision may publish a result or clear input
   after a copy. Use `session.canExport` for scrubbed exports, including shortcuts.
   Leftovers and unexpected model fallback require review.
6. **Dependencies.** Prefer web platform APIs. Document new dependencies in
   [ADR-0006](docs/adr/0006-stack-toolchain.md).

## Where to work

- **Detection or generation** – [Core types](src/core/types.ts), [engine](src/core/engine.ts), [detector guide](docs/detectors.md).
- **National IDs, local field aliases or address formats** – [Country packs](docs/adr/0008-country-packs.md). Keep pack-specific generators and preserve rules with the pack.
- **Model, labels or thresholds** – [Detection decision](docs/adr/0001-pii-detection.md), [worker](src/worker/detect.worker.ts), [evaluation](docs/evaluation/README.md).
- **UI and session state** – [Session](src/state/session.svelte.ts), [commands](src/lib/commands.svelte.ts), [worker protocol](src/worker/protocol.ts).
- **Theme or icons** – [Shared tokens](src/tokens.css), [visual identity](docs/adr/0005-visual-identity.md).
- **Desktop or packaging** – [Electron shell](docs/adr/0007-desktop-shell.md), [Windows](docs/windows.md).
- **Website or screenshots** – [Website guide](docs/website.md). Astro has a separate install and checks.

## Code conventions

- Keep `src/core` pure. Handle DOM, storage, network, model loading and filesystem
  I/O at the boundaries. Validate inputs there. Keep Svelte components thin.
- Use strict TypeScript, type-only imports and named arrow-function exports.
  Do not use `any`. Reserve default exports for Svelte components and config files.
  Node runs scripts with type stripping. Use erasable syntax and `.ts` extensions
  for relative imports in those scripts.
- Name domain values explicitly, such as `detector`, `keyValues` and `sourceStart`.
  Reserve single letters for short indices and formulas. Comment only non-obvious
  constraints or useful exported contracts.
- Keep orchestration at one level of abstraction. Use guard clauses, named
  intermediate values and short callbacks. Avoid nested ternaries, conditional
  spreads and statements that mix decisions, mutation and I/O.
- Extract helpers by responsibility. Keep them local until reuse or a module
  boundary warrants moving them. Use a named options object for more than four
  independent arguments.
- Normally keep production functions under 50 lines with cyclomatic complexity
  below 15. Explain local exceptions when splitting a parser, span algorithm or
  numerical routine would obscure it. Reread each changed function before finishing.

## Research notes

Run research on the current machine by default. Use another machine such as
shakuras only when the user explicitly requests it for that session. Follow
the [optional worker protocol](docs/research/worker.md). Never substitute
another host silently for a requested benchmark machine.

Before a hill-climbing session, consult the [research roadmap](docs/research/roadmap.md).
Afterward, link the results there and record any open questions or follow-up
experiments.

When project work reveals a non-obvious result that could help other developers
or researchers, add it to the [research notebook](docs/research/observations.md).
Include useful negative results. Record the evidence, scope, limitations and a
way to reproduce or test the observation. Distinguish measurements from proposed
explanations. Use synthetic examples only and respect evaluation splits.
Keep the notebook public and versioned with the project. Publishing a website
article from these notes requires a separate decision.

Follow the [timing protocol](docs/research/timing.md) for performance measurements.
Keep enough information to rerun timings separately from accuracy experiments.
Use quiet reruns for published speed claims and model selection.

## Verification

Use the Node version in [.node-version](.node-version) and `npm ci` at the root.
Run `npm run models:fetch` once for the real model. Use the local toolchain.

- Every change must pass `npm run check` and `npm run test`. Use
  `npx vp check --fix` for formatting and automatic fixes.
- Cover pure logic with unit tests and golden fixtures. For detection changes,
  `npm run spike` must print `PASS`. Use the [release probes](docs/evaluation/release-audit.md)
  to check for surviving fragments and unwanted replacements.
- Verify UI changes manually. The [development guide](docs/development.md)
  covers renderer tests, packaging and offline checks. The Node spike alone
  cannot verify browser or Electron inference.
