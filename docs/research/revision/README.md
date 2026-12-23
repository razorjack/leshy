# Rechecking the two manuscripts

December 23, 2026 · Desktop 0.9.2 · voidray, macOS arm64 · WebAssembly

- [Corrections](corrections.md) revisits [When Removing a False Positive Exposes Sensitive Data](../drafts/false-positives.md).
  The reciprocal intervention held in all eleven losses. The earlier
  claim about 244 other lines needed a correction. For one of those
  lines, coverage was unchanged but a fake changed.
- [Terminal inputs](terminal.md) revisits [Identical Terminal Styling, Different Protection](../drafts/terminal-styling.md).
  Swapping highlights together can hide a reversal visible when they
  change separately. The starting terminal state and salt also limit
  what we can conclude from the output examples.

Both remain unpublished working drafts. No detection, generation,
export, packaging or website behavior changed. The [plan](plan.md)
started at `9720fa6` after review of `1cfea3a` and the first corrections
in `2554a0e`. The 768 input combinations were fixed in `b8589b2` and
the smaller targeted substitutions in `51d4005`. The [salt extension](plan.md#extension-after-the-first-terminal-checks)
was fixed in `719786a`. None of these panels is a blind test.
The [review bibliography](../literature/peer-review-sources.csv)
is a list of leads, with verification notes supplied by the reviewer.

## Manuscript history

Both manuscripts report Leshy Desktop 0.9.2 on synthetic text.
The manuscript version tracks revisions to the articles, independently
of the software version.

- **v0.4 · December 23, 2026.** Editorial review of v0.3. We clarified
  the replay interventions in the Keep figure and compared the same
  JSON records before and after projection. We rechecked the archived
  results without rerunning the models, Desktop or tmux.
- **v0.3 · December 23.** The evidence snapshot is Git commit
  `445250db956046a49556c7fc57c58d52c26ef0dc`. The experiments below
  separate new captures, replay and checks through the application.
- **v0.2 · December 22.** `2554a0e` corrected the matched comparison
  of deletion and Keep and described the individual styling transitions.
- **v0.1 · December 22.** `1cfea3a` contains the initial review copies
  of both articles and their two generated figures.

The review package contains selected sources and evidence. Its offline
checker verifies file hashes and selected calculations. Full reproduction
requires the project checkout and the model files.

## What was rerun

The previous [transfer study](../transfer/README.md) provides the
synthetic inputs, predictions on existing inputs and comparison hashes.
We reused those predictions for identical inputs after checking corpus
and data digests. The exchange, correction and consumer experiments
also checked unmodified output hashes. We ran new GLiNER captures
for the order panels and reset suffix, decoding each order with both
lookups on the same scores. We checked proposal and score stability by
repeating the first input in each order group. Fresh worker calls
used the shipping lookup only.

| Desktop batch                     | Inputs | Full result differences from Node |
| --------------------------------- | -----: | --------------------------------: |
| Public, five views and both roles |    960 |                                 0 |
| Same with a final reset           |    960 |                                 0 |
| Original four-way order test      |    384 |                                 0 |
| New combinations                  |  3,072 |                                 0 |
| Targeted substitutions            |     96 |                                 0 |
| Individual technical sites        |    262 |                                 0 |

[Worker receipt](worker.json) · [Input definitions](../../../scripts/studies/revision/worker-inputs.ts)
· [Production worker driver](../../../e2e/transfer.ts)

The 5,734 inputs include repeated documents. These are engineering
agreement checks on one machine. They do not measure throughput or
accuracy in the field. Experimental branches, evidence exchanges and
alternate lookups ran in Node. We ran the two-control collision check
twice, using a fresh temporary Electron profile each time and intercepting
clipboard writes.

On the verification pass we regenerated all 27 data files in a clean
output directory. CSV bytes and parsed JSON values matched. We reused
the order and suffix captures and the six worker batches. We repeated
the short model traces, invoice inference, terminal captures and
collision UI check. This tests repeatability on the same host.

## Check the archived results

Use Node 24.18.0 and the repository install from `npm ci`. No model
files or terminal sessions are needed for these checks.

```sh
npm run test -- tests/research-revision.test.ts tests/research-transfer.test.ts
node scripts/studies/transfer/figures.ts
```

The [tests](../../../tests/research-revision.test.ts) compare masks,
hashes, gains, selectors, filters, source intersections and consumer
results. A successful check alone cannot establish that the models
or renderer generated those files.

## Regenerate from the synthetic inputs

Follow the [previous reproduction guide](../transfer/README.md#reproduce-the-tables)
through the desktop captures. Keep its `work` directory. The programs
and verified weights must match, including macOS grep and jq. Use a
fresh directory for new captures. We used Python 3.15.3 with standard
library modules, tmux 3.8a and the project toolchain. The renderer and
terminal steps need a local desktop and private tmux sockets. No script
should send a captured record to the operator's terminal.

```sh
set -eu
t=scripts/studies/revision
d=$(mktemp -d .benchmark/revision.XXXXXX)
out="$d/results"
mkdir "$out"
node "$t/exchange.ts" "$work" "$out"
node "$t/corrections.ts" "$work" "$work/application.json" "$out" scope
node "$t/collision.ts" "$out"
for suite in old new substitutions; do
  node "$t/capture.ts" "$d/$suite.json" "$suite"
  node "$t/orders.ts" "$d" "$out" "$suite"
done
node "$t/trace.ts" "$d" "$out"
node "$t/invoices.ts" "$out"
node "$t/reset.ts" "$d"
node "$t/corrections.ts" "$work" "$work/application.json" "$out" reset "$d"
node "$t/consumers.ts" "$work" "$d" "$out"
python3 "$t/parse.py" "$d" "$out"
node "$t/salts.ts" "$work" "$out"
node "$t/state.ts" "$work" "$out"
npm run desktop:build
unset ELECTRON_RUN_AS_NODE
node e2e/transfer.ts "$d" revision
node "$t/verify.ts" "$d" "$work/application.json" "$out"
node e2e/revision-collision.ts "$out"
```

Compare every archived data file, treating JSON formatting as incidental.

```sh
python3 - "$out" <<'PY'
import json
from pathlib import Path
import sys
expected = Path("docs/research/revision")
observed = Path(sys.argv[1])
for path in sorted(expected.iterdir()):
    if path.suffix not in {".csv", ".json"}:
        continue
    decode = json.loads if path.suffix == ".json" else bytes
    if decode(path.read_bytes()) != decode((observed / path.name).read_bytes()):
        raise SystemExit(f"Difference in {path.name}")
print("Archived tables and traces agree")
PY
```

A different runtime, renderer version or core count changes worker
metadata. Compare the per-batch input and result digests separately
before attributing any discrepancy to inference. The collision UI
check adapts to a new salt. Inspect a failed or ineligible example
rather than rerunning until a favorable name appears.
