# Do the two failures transfer?

December 22, 2026 · Leshy Desktop 0.9.2 · voidray, macOS arm64

- [Terminal styling](terminal.md). The same visible invoice produced
  three kinds of output for one name in the shipping pipeline. Swapping
  the order of two style parameters on JSON keys in jq and grep had
  **no** effect on which sensitive letters desktop GLiNER covered.
  A separate check found damage to erase commands.
- [False positives and Keep](corrections.md). Removing a technical
  prediction exposed a name on another line in nine independently
  authored cases on desktop. We reproduced the effect with Keep on
  seven cases where the second spelling differed, then reversed it by
  changing only the evidence used to find repeats.

The [protocol](../transfer-protocol.md) at `76e2d98` precedes scoring.
The [incidents](../../../scripts/studies/transfer/incidents.ts) and
selectors were fixed at `3127d66`. The [first follow-up](follow-up.md),
[scope tests](scope-plan.md), [reciprocal intervention](keep-plan.md),
the [review screen](review-plan.md), [boundary test](boundary-plan.md),
[JSON projection](projection-plan.md) and [opportunity check](opportunity-plan.md)
record what we already knew when we chose each subsequent test.
The terminal display probe was exploratory. No engine changes.

## Check the evidence without running the models

The [terminal manuscript](../drafts/terminal-styling.md) uses the
32 desktop rows of [invoice.csv](invoice.csv). The [corrections
manuscript](../drafts/false-positives.md) uses the eleven trials
in [exchange.csv](exchange.csv) where a different spelling lost
coverage. These span seven source cases. From the repository root,
with Node 24.18.0, check both SVGs against the tables or generate
copies in a new directory. The figure script needs no dependencies.

```sh
node scripts/studies/transfer/figures.ts
node scripts/studies/transfer/figures.ts "$(mktemp -d)"
```

After `npm ci`, run `npm run test -- tests/research-transfer.test.ts`
to check the trial counts, source positions, mask comparisons,
interventions, control damage and renderer reports.

On December 22 we repeated inference for the [original styling
study](../style-order/README.md#reproduction) and [original deletion
study](../repeat-evidence/README.md#reproduction) on the same host.
All five styling tables, ten deletion tables and three reference files
matched byte for byte. We reused the fresh Edition 2 application capture
below for the public deletion rows. Replaying the follow-up from fresh
captures also reproduced all 19 CSVs here. Reproducing calculations
on the same machine adds no independent incidents.

## Reproduce the tables

Use this revision, Node 24.18.0, `npm ci` and `npm run models:fetch`.
The research adapters also need the verified `nym-small` and `pii-small`
files from the [benchmark manifest](../../evaluation/v1/models.sha256).
`npm run benchmark:v1:fetch` fetches the complete set. The test host
had jq 1.8.2, macOS `/usr/bin/grep` 2.6.0-FreeBSD, and tmux 3.8a.
Other programs with the same names can emit different bytes. Check the
[input hashes](program-inputs.csv) before comparing results.

All captures used local ONNX Runtime Web 1.27.0 and WebAssembly. In Node,
the paired GLiNER lookup runs and Nym used six threads. The collision
study used single-threaded GLiNER and Newmean. We used the default
research salt `leshy-v1` unless specified. These are accuracy checks.
There are no speed claims. Captures contain synthetic inputs or predictions
and stay under the ignored `.benchmark` directory. Use a new directory
for each run. Several scripts refuse to overwrite results.

```sh
set -eu
mkdir -p .benchmark
work=$(mktemp -d .benchmark/transfer.XXXXXX)
out="$work/tables"
mkdir "$out"
t=scripts/studies/transfer
node "$t/program-capture.ts" "$work"
node "$t/program-capture.ts" "$work" raw
node "$t/program-score.ts" "$work" "$out"
node "$t/raw-score.ts" "$work" "$out"
node "$t/erase.ts" "$work" "$out"
node "$t/invoice.ts" "$out"
node "$t/projection.ts" "$work" "$out"
node "$t/record-example.ts" "$work" "$out"
for m in gliner demo nym; do node "$t/capture.ts" "$work" "$m"; done
for mode in reference study; do node "$t/replay.ts" "$work" "$out" "$mode"; done
node "$t/keep.ts" "$work" "$out"
node "$t/exchange.ts" "$work" "$out"
node scripts/studies/budget-application.ts "$work/application.json" capture
node "$t/scope.ts" "$work" "$work/application.json" "$out"
node "$t/review.ts" "$work" "$work/application.json" "$out"
node "$t/boundary.ts" "$work" "$work/application.json" "$out"
node "$t/opportunities.ts" "$work/application.json" "$out"
for table in "$out"/*.csv "$out"/reference.json "$out"/record-example.json; do
  cmp "$table" "docs/research/transfer/$(basename "$table")"
done
```

The [replay](../../../scripts/studies/transfer/replay.ts) runs once
without instrumentation. In a separate process the [intervention
helper](../../../scripts/studies/repeat-intervention.ts) intercepts
exactly two calls in memory and checks the unmodified baseline against
the [reference hashes](reference.json). The hook only affects that
Node process. Every trial checks output reconstruction against the
source ranges. For individual examples, set `SHOW_WITNESSES=1` during
the study, Keep or erase step.

## Check the desktop and terminal

Use the local Electron build and the Playwright setup in the
[development guide](../../development.md). Continue in the same shell.

```sh
npm run desktop:build
unset ELECTRON_RUN_AS_NODE
node e2e/transfer.ts "$work"
node e2e/transfer.ts "$work" raw
node "$t/worker-check.ts" "$work" "$out"
node e2e/transfer-keep.ts "$work" "$out"
node e2e/transfer-review.ts "$work/application.json" "$out" worker
node e2e/transfer-review.ts "$work/application.json" "$out" controls
node "$t/display.ts" "$work" "$out"
npm run test -- tests/research-transfer.test.ts
```

The [worker check](worker.json) used Electron 44.12.2 with temporary
profiles and the unmodified desktop worker. It matched full result hashes
for 960 JSON records, 768 original message variants and 768 collision
inputs. For the 32 invoice inputs the comparison was on output text
after removing styling. All worker records passed the range and output
checks. The [Keep check](keep-worker.json) matched all 1,041 results
from 347 baseline, Keep and undo sequences. Four additional UI checks
used the actual Text and Table controls. The [broader replay](review-worker.json)
matched all 3,999 results from 1,333 Edition 2 sequences. The
[interface check](review-controls.json) tried each of 16 unchanged
results through both controls in another temporary profile. The UI
comparison uses the displayed text before and after each action within
that session. None of these checks verifies
experimental Nym or the alternate GLiNER lookup in Electron.

The [display script](../../../scripts/studies/transfer/display.ts) starts
temporary, private tmux servers. It checks the complete stored worker
result digest before rendering the synthetic grep outputs. Review
[display.json](display.json) separately from the worker environment
metadata. Do not send arbitrary logs to a terminal to reproduce this study.
