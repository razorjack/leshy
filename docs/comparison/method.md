# Independent pipeline comparison

Leshy at `4c1d97f`, December 17, 2026. This is a local study. The desktop
application, website results and campaign holdouts are unchanged.

## Before running

The question is whether replacing the current desktop pipeline with the
experimental Nym Small pipeline would reduce exposure on new debugging
documents. Both pipelines are frozen. No thresholds are selected on these
examples. The model weights, resolver and surrounding rules jointly determine
the output, so the results compare complete pipelines.

- **Desktop** runs GLiNER X-Small with the repository's desktop configuration,
  detector thresholds and Node implementation of the worker model.
- **Nym** runs the accepted Nym Small adapter and policy, including the
  second inference pass when casing or spacing warrants it.
- **Context** is a diagnostic control. It uses GLiNER with the stock thresholds
  and adds the experimental record, speaker, stated-person and person-field
  rules. It omits Nym's tokenizer, model, alternate inference and span filters.

The [corpus](../../scripts/comparison/corpus.ts) contains 32 examples per
family per language in English, German and Polish. The 18 positive and six
negative families include free text, records, tickets, chat, wire formats,
logs and clean developer text. Twelve batch documents cross model windows.
The 1,728 positive documents contain 3,840 annotated occurrences, including
repeated values, with 576 additional clean controls. Names, addresses and
organizations are composed from independent synthetic lists. The renderer
records offsets as it inserts each value.

The corpus hash was fixed before inference. No input duplicates any document
from either campaign's development or validation set, the original calibration
or test set, or the published edition-one debugging set. A separate check
found no shared complete marked value after NFC composition, lowercasing and
space collapsing. Vocabulary and concepts still overlap. The same developer
designed the evaluation with knowledge of the campaign. These templates are
correlated and cannot establish the expected failure rate on private pastes.

## Scoring

The main outcome is the number of positive documents with **any identifying
text exposed or a failed scan or integrity check**. Each document counts
once. Paired counts distinguish failures common to both pipelines from
failures specific to one. Clean documents changed or failing a check count
separately. Lower counts are better.

The [scorer](../../scripts/climb/score.ts) checks offsets, unchanged text
outside replacement ranges, unchanged replacement values, blanket redaction
and JSON syntax. The [runner](../../scripts/comparison/pass.ts) also parses
the embedded JSON in event records. No other embedded language has a full
parser check. A complete failure counts against the main outcome even when
the scanner returns no replacements.

For outputs passing integrity checks, a whole miss leaves every identifying
letter or digit visible. A fragment leaves some. The scorer excludes
standalone organization conjunctions `and`, `und` and `i` and checks for
literal reappearance. This heuristic does not detect every possible disclosure.
Excess counts UTF-16 code units replaced outside annotations. Inexact counts
occurrences lacking a single replacement with matching type and boundaries.
The numeric breakdown excludes defective documents. The case export records
their defect separately. Whole and fragment indexes refer to the zero-based
annotation order within each document.

## Reproduction

Use the repository's Node version and lockfile. With the verified model files
already installed, the comparison runs entirely offline. On a new machine,
`npm run models:fetch` prepares GLiNER and `npm run benchmark:v1:fetch`
downloads the full edition-one set, including Nym Small.

```sh
npm ci
npm run test -- tests/comparison.test.ts
node scripts/comparison/run.ts
```

[The runner](../../scripts/comparison/run.ts) verifies the pinned model
hashes and runs separate Node processes in the order desktop, Nym, context,
Nym, desktop. Three warm-up documents precede each pass. The program checks
that both main pipelines repeat their own full result digests and case scores.
The median and 95th percentile pool the two passes for each main pipeline.
Timings include inference and scrubbing, exclude scoring and startup, and
use no interactive window cache. Peak RSS includes the Node process.
This machine used an Apple M1 Pro, macOS arm64, Node 24.18.0 and native ONNX
Runtime. Electron uses a different runtime. These timings do not predict
interactive editing latency.

The runner writes `.benchmark/comparison/summary.json` and
`.benchmark/comparison/cases.csv` locally. Compare the latter byte for byte
with the decompressed snapshot. Timing and memory vary between runs. Neither
export includes input, output or replacement maps.
