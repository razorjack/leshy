# Application worker evaluation · Methods

This is the correctness part of Edition 2, session 2. See the
[results](../../evaluation/v2/application.md) and the separate
[quiet protocol](quiet.md). All inputs are synthetic.

## What was held constant

We reused the [session 1 incidents](independent/methods.md) with the
original checksums, ordering, offsets and scoring. This is a paired
transfer check on known cases. It adds no independent incidents.
The desktop and demo code predates the new panel. We kept both
shipping integrations, the experimental Nym policy and their model
assets unchanged. The new runner at `71e00a7` and the UI checks at
`75afa3d` preceded worker inference. The comparisons are descriptive.
Neither the new analyses nor the application checks were part of the
original eleven-adapter preregistration.

- Electron loaded the compiled desktop shell at `app://leshy/`. We
  launched the built GLiNER X-Small worker with the normal configuration.
  In a separate Electron process we loaded the experimental Nym Small
  [worker](../../../e2e/nym.worker.ts) with `?cache`, its existing
  [selection policy](../../../scripts/studies/nym-config.ts) and at most
  32 cached windows. No alternative representation, context pass,
  coordinate repair or tracing was enabled. The app still selects GLiNER.
- Headless Chromium loaded the production demo under `/demo/` using
  Playwright's local file fulfillment on a loopback origin. The demo
  reads the compressed model and runtime files. There is no external
  request, service worker, hosting provider or enclosing website frame
  in this test. The browser worker uses Newmean Small.
- The [runner](../../../e2e/edition2.ts) sends requests directly to
  workers from the page. A new worker warms up for each rendering.
  Every independent document starts with `forget`. No interactive
  settings or random installation salt are exported to that worker.
  We use the worker configuration defaults for a reproducible
  comparison. The UI checks use separate profiles and compare values
  only within a profile.
- These workers return final replacements, output and leftovers. They
  do not return proposals. The application tables use only the final
  fields of the [frozen scorer](../../../scripts/edition2/panel/score.ts).
  A warmup failure, unexpected fallback, timeout, invalid range or
  alteration outside an edit aborts a batch. Keep failed batches
  incomplete. Never substitute rules-only results for them.

## Reading the data

[Application rows](../../evaluation/v2/application.csv) count whole,
partial and full coverage of clear mentions using identifying letters
and numbers. `exposed` counts uncovered letters and numbers. `literal`
counts marks whose exact value occurs anywhere in the output after
removing the experiment's color codes. `unsafe` counts positive documents
with at least one uncovered identifying position. `alarms` counts
changed control documents. `damaged` and `controlDamaged` count marked
technical strings touched. `extra` counts source UTF-16 units replaced
outside all sensitive marks and color commands on positives. A touched
technical label is a useful diagnostic even when a wider replacement
was defensible. `styleChanges` counts altered sequences of SGR commands
across both sides. A preserved sequence alone cannot prove that the
same visible characters still carry the same formatting.

Repeated mentions must share both group and spelling. `eligible`
requires an exact replacement span at every occurrence. Only those
groups can count towards `inconsistent`. This cannot establish that
aliases stayed linked or that unrelated words stayed unlinked.
Ambiguous roles are counted separately.

[Paired changes](../../evaluation/v2/application-pairs.csv) go from
`reference` to the row's worker and rendering. The reference is either
the same worker on plain text or desktop GLiNER on the same rendering.
Gains and losses are individual identifying positions. New whole misses
and recoveries count mentions. New and cleared alarms count controls.
Do not add correlated renderings together to estimate risk.

[Adapter comparisons](../../evaluation/v2/application-adapters.csv)
go from the named session 1 adapter to the application. We recompute
the joint fingerprint of all 36 session 1 checkpoints before using
their per-document output hashes. Positive and control text changes
include changes to the replacement itself. A changed positive mask
requires a difference in at least one clear identifying position.
Zero compared pairs means the adapter has no usable comparison on
that view. An absent row means the adapter was never scheduled there.
Execution backend, model preparation and resolver settings can change
together. These differences do not isolate one causal effect.

[Stability](../../evaluation/v2/application-stability.csv) is an exploratory
check added after inspecting the first desktop counts. Follow each
original mark, positive document and control across plain text and
both log positions, then across all five views. Count each once if
the condition holds in any view or in every view. The two sets
overlap. These are stress tests with different opportunities for
failure, so do not compare their rates as population estimates.

The [archive](../../evaluation/v2/application.json.gz) has one array of
192 final scores per rendering in fixture order, alternating positive
and control. Each score's targets follow the nontechnical marks in
source order, including ambiguous marks. Each bit represents a covered
or exposed identifying character. The archive omits source text,
replacement maps and per-document output hashes. It retains a digest
of the complete ordered results to check future runs.

## Interaction checks

- The [edit study](../../../scripts/studies/worker-edits.ts) uses 96
  sequences of six requests including undo. It changes words, spacing
  and token counts before a person. Compare every complete response
  with a second worker that receives `forget` before every request.
  The demo has no reusable model window cache. Separate cache-dependent
  changes from changes caused by different text. For the latter compare
  the center name with the original, including relative replacement
  ranges, type and fake. The cases reuse names and positions.
- A separate 400-line trace ends with a repeated email. Check coverage
  at the end, identical replacements in the short control, Keep, a
  changed salt, rules-only behavior and restoration after clearing.
  On a fresh worker, submit the short revision when detection of the
  long revision starts. Check the last result and record any earlier
  result that arrived first. A single observed interleaving cannot
  establish correctness for every cancellation race.
- [UI tests](../../../e2e/edition2-ui.ts) exercise both shipping apps.
  Keep a repeated email from the text and the table, restore it,
  force redaction of a repeated numeric ID and clear the input.
  With model files withheld from a separate profile, require review
  before Copy or Save becomes available, then check that a revision
  invalidates review. This checks availability without writing to the
  clipboard or disk. The experimental worker has no shipping UI.

### Checking the repeated name in `a21`

After seeing one inconsistency, we ran an isolated check on shakuras.
From the same build and virtual display, use
[`withHost`](../../../e2e/edition2-host.ts) with `nym` and a fresh
[`scan`](../../../e2e/edition2-scan.ts) for each of the positive
`plain` and `early` rows of `a21` from `inputs().panel`. Send a single
request with `forget: true`. Check that `finalScore` matches the entire
corresponding checkpoint score including its output digest. Find the
edits with source bounds equal to the two person marks and compare
their detector, type and whether the two replacements are equal.
Do not persist the mapping. We observed `person` twice on plain text
and `org` followed by `person` in the early log. The second view
includes both prefix and suffix lines. The test does not isolate
which surrounding lines caused the difference.

## Reproduction on shakuras

Start with the verified [session 1 scratch build](independent/methods.md)
and its `.benchmark/edition2/independent/` checkpoints. Use the same
source files and dependencies, with the session 2 additions through
`2025cb9`. The [identity checks](../../../scripts/edition2/application.ts)
cover the source snapshot and the rendered panel. The remote checkout
itself remains at `0740c6e`. Its Git HEAD alone cannot identify the
disposable build. Preserve the ignored scratch results and use a
fresh directory for a new build.

Use Node 24.18.0, installed locked dependencies and the three verified
local model directories. Install optional Playwright 1.63.0 under
`e2e` with its matching Chromium headless shell. Vite stalled during
transformation in the nested ignored archive. The successful build
used an isolated dependency copy, the thread settings below and a
temporary empty Git directory in the archive for ignore discovery.
No Git marker or dependency change is needed in the original checkout.

```sh
export RAYON_NUM_THREADS=4 UV_THREADPOOL_SIZE=8 TOKIO_WORKER_THREADS=2
node scripts/fetch-model.ts --check
node_modules/.bin/vp build --mode desktop --outDir .benchmark/s2/desktop/dist
node_modules/.bin/tsc -p tsconfig.electron.json --outDir .benchmark/s2/desktop/electron/out
cp package.json .benchmark/s2/desktop/
node scripts/studies/nym-build.ts s2
npm run demo:build
```

Check packaged model bytes against their sources. Keep the experimental
build out of release artifacts. Unset the inherited Electron Node mode
and use a short private temporary path for Chromium's socket. Run one
process at a time under a virtual X display. The worker used
`/proc/$$/cwd/.benchmark/s2/tmp` for the short path. The equivalent
commands below use a private temporary directory. Do not preload the
timing recorder.

```sh
unset ELECTRON_RUN_AS_NODE WAYLAND_DISPLAY DISPLAY
export XDG_SESSION_TYPE=x11 LIBGL_ALWAYS_SOFTWARE=1 LESHY_LOAD=shared
export TMPDIR="$(mktemp -d /tmp/leshy-app.XXXXXXXX)"
for model in gliner nym demo; do
  xvfb-run -a node e2e/edition2.ts "$model" || exit 1
done
xvfb-run -a node e2e/edition2-ui.ts
node scripts/edition2/application-collect.ts
rmdir "$TMPDIR"
```

The runner validates saved checksums on restart. The UI record and
collector require new destinations. Compress the resulting
`.benchmark/s2/application.json` with gzip and a zero timestamp.
Verify the compressed SHA-256 after transfer and put it in
`docs/evaluation/v2/application.json.gz`. On the coordinator run
`node scripts/edition2/application-export.ts --write` to produce the
four CSVs. Omit `--write` to verify them without changing any file.
