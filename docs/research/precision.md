# Reducing false alarms in debugging text

The December 19 comparison holds each model and its predictions fixed and
changes the shared engine from `042fbd5` to `af15b68`. On the 600 documents
from [benchmark edition one](../evaluation/v1/README.md), desktop false
alarms fell from 96 to 66 and demo false alarms from 60 to 30. Both
replaced less text outside the annotations. Across all 47 suites and
five backends, no previously covered unit of annotated text became
uncovered. The engines still miss sensitive values.

[Results by suite and backend](precision.csv) · [Worker measurements](renderer.csv) · [Research notebook](observations.md)

## What changed

The changes address decisions that Leshy makes around model predictions.
The desktop still uses GLiNER X-Small and the website demo still uses
Newmean Small. No weights, inference thresholds or prompts changed.

- Leshy uses fields, headers and delimiters to identify diagnostic text,
  type declarations, method names, table captions and UI controls. An
  adjacent argument, default value or following row can contain a name.
- A service label can help find an identity elsewhere in the input.
  Several filters now run after resolving repeats. Company fields supply
  evidence for short trading names, including names made of common words.
- The rules also scan visible terminal text, then map detections to
  source offsets and retain raw-input coverage. The model runs once.
  **Replacements can change** for values split by color commands. Their
  seed now uses the visible value. Internal style changes move to the
  end of the replacement, preserving their order and the style of the
  following text. See [format handling](../adr/0003-format-handling.md).
- Recovery of names in misaligned rows, after headings and in qualified
  calls, and of credentials repeated alongside Git identifiers, helped
  avoid losses from more selective filtering. The [notebook](observations.md)
  includes counterexamples to earlier versions.

## Results with WebAssembly inference

Each cell shows the number of affected documents before and after the
engine changes. A false alarm is a clean document with at least one
replacement. An exposure means an annotated value retained identifying
letters or digits under the [audit scorer](../../scripts/climb/score.ts).
The two counts have different denominators. Each row gives the clean
count and the total size, including cases with sensitive values.

| Suite                       |   Clean / total | Desktop alarms |   Demo alarms | Desktop exposures |  Demo exposures |
| --------------------------- | --------------: | -------------: | ------------: | ----------------: | --------------: |
| Published fresh             |       180 / 600 |        96 → 66 |       60 → 30 |             1 → 1 |       109 → 103 |
| Validation                  |     612 / 2,505 |       156 → 84 |      191 → 75 |         136 → 133 |       727 → 670 |
| Earlier transfer            |   2,304 / 9,216 |  1,806 → 1,566 |   1,032 → 828 |         808 → 776 |   3,020 → 2,909 |
| Service and UI development  | 10,368 / 51,840 |  6,668 → 2,564 | 4,311 → 1,859 |     5,299 → 5,181 | 17,795 → 17,549 |
| Service and UI confirmation | 10,368 / 51,840 |  7,492 → 5,792 | 4,859 → 3,758 |     4,526 → 4,235 | 17,410 → 16,875 |
| Widget confirmation         |     720 / 3,240 |        505 → 0 |       350 → 4 |           112 → 0 |        426 → 28 |
| Clock confirmation          |   2,016 / 6,048 |    1,136 → 567 |     784 → 443 |         620 → 102 |       703 → 244 |

The headline benchmark has a stricter definition of leakage. Any uncovered
part of a marked value counts, even a separator. On the built desktop
worker, 775 of 810 marks were fully covered, 35 partially covered and
none entirely missed. That leaves **35 documents** with an uncovered
part, including one with six identifying characters left. The demo
fully covered 702 marks, partially covered 30 and missed 78. The website
benchmark remains a record of the engine it originally measured.

The 51,840-document confirmation exercise is a useful limit on the
precision result. The desktop cleared 4,104 development alarms but only
1,700 confirmation alarms, with the same number of controls. It still
changed more than half of those clean confirmation inputs. Widget
controls are much easier to recognize because the markup supplies
specific evidence about their role. A perfect result on one synthetic
widget suite cannot establish general safety for accessible names.

## What the totals conceal

Each backend processed 373,421 synthetic cases, including 79,297 clean
controls. These are counts of test cases. Layouts, names and messages
recur, and several suites transform earlier examples. Totals depend on
how often we generated each situation. They do not estimate how often
a problem occurs in production.

| Comparison across all suites                | Desktop WebAssembly | Demo WebAssembly |
| ------------------------------------------- | ------------------: | ---------------: |
| Clean documents changed                     |     42,319 → 19,702 |  26,456 → 11,692 |
| Previously clean documents newly changed    |                  37 |              121 |
| Previous alarms cleared                     |              22,654 |           14,885 |
| Documents with an identifying exposure      |     39,027 → 22,287 |  83,491 → 58,962 |
| Previously covered marked UTF-16 units lost |                   0 |                0 |
| Extra visible units newly masked            |               2,923 |            4,035 |
| Documents with any such new masking         |                 235 |              234 |
| Extra visible units restored                |             914,586 |          538,865 |

Both WebAssembly models reduced the clean alarm count on 44 of the 46
suites with clean controls. The two unchanged suites were `neighbors`
and `original`. The remaining suite, `distance`, has no clean controls.
All new clean alarms for both WebAssembly models were on
`clocks-confirm`. That suite also accounted for 2,664 of the 2,923
newly masked visible units on desktop and 3,714 of 4,035 in the demo. In the rules-only path 136 appeared there and five on
`highlight`. The latter include translated captions in speaker position
and a process in an owner column. The roll-up also hides changes to
non-sensitive text in sensitive documents. On the published fresh set
the demo masked five extra units in one input even as total excess fell
from 868 to 717. On desktop it fell from 2,532 to 2,232 without any new
excess at previously untouched offsets.

The privacy check compares coverage at **each source offset**, including
punctuation. A newly covered surname cannot cancel out a newly uncovered
first name. We also checked for newly unsafe documents, errors and
integrity violations. No comparison introduced any. This says nothing
about missed annotations or unseen input. Manual review remains necessary.

## Follow-up on colored code

A final adjustment from `e675148` to `af15b68` keeps colored SQL casts,
job names and method names intact. Only `highlight` changed in the
47-suite comparison. The desktop cleared another 33 alarms and the
demo cleared another 36. Neither lost coverage. The [additional
comparison](terminal-symbols.csv) isolates that change on `highlight`
and a separate 4,224-case challenge, `terminal-symbols`. We kept the new
challenge out of the totals above. It varies color placement in 1,056
examples that share eight layouts.

Each model covered all 3,456 marked values on this challenge. The
desktop changed 189 of 768 clean cases before the adjustment and 26
afterward. The demo went from 172 to 15. The [notebook](observations.md#coloring-a-statement-can-turn-a-sql-cast-into-a-sensitive-value)
includes a counterexample to an earlier version of this filter.

We verified the built workers on `fresh`, `validation`, `highlight` and
`terminal-symbols` at `af15b68`. The [eight result hashes](renderer.csv)
matched the corresponding single-threaded WebAssembly replays. The
desktop worker and native ONNX produced different spans in 263 of
12,288 highlighting cases. The demo matched native on all four suites.
To repeat these checks, follow the [renderer setup](observations.md#runtime-disagreement-can-be-larger-on-the-second-set-of-layouts)
using the runner at `4248783`. Use no flag for `fresh`, then
`--validation`, `--highlight` and `--terminal-symbols`. The renderer CSV
calls the validation split `valid`.

## New examples after the engine was frozen

We made one more [paired comparison](bundles.csv) at the same two
revisions after freezing `af15b68`. It includes 20 clean excerpts, all
380 ordered pairs of different clean excerpts, 20 sensitive records and
800 combinations of a clean excerpt and a sensitive record. Neither
model lost any previously covered text or introduced any new clean alarms.

| WebAssembly model | Alarms on 400 clean inputs | Clean excerpt touched in 800 mixed inputs | Exposures on 820 sensitive inputs |
| ----------------- | -------------------------: | ----------------------------------------: | --------------------------------: |
| Desktop           |                   163 → 67 |                                  181 → 70 |                             6 → 5 |
| Demo              |                    129 → 0 |                                   144 → 4 |                           42 → 42 |

These 1,220 cases are outside the 47-suite total. They reuse familiar
formats and give many observations of the same words. The [notebook](observations.md#joining-two-excerpts-can-change-coverage-across-a-blank-line)
explains how repeating a scan after concatenation can change the result.
Use the paired runner from `eb45dbd` with suite `bundles`.

## Evaluation history

We inspected development examples and used validation and previously
published results repeatedly as regression checks. The earlier transfer
suite also informed this work. The original, fresh and validation suites
are not independent evaluations of this change.

The [service and UI generator](../../scripts/studies/precision.ts)
uses different layouts and partly different vocabularies for `explore`
and `confirm`. Other generators use paired development and confirmation
suites. We examined aggregate results on the latter, without inspecting
individual rows. The confirmation runs were staged during development.
Two failures on `echoes-confirm` and `counterparts-confirm` informed
subsequent work. We retained both as regression checks and added new
trading-name and widget challenges. The latest widget confirmation used
a frozen engine. The separate campaign final holdout was never opened.

## Reading the CSV

One row describes a suite paired within a backend. `wasm` and `demo-wasm`
use single-threaded ONNX Runtime Web in Node. `desktop` and `demo` use
native CPU inference. `rules` supplies an empty prediction list. Repeated
runs of the same suite across backends are comparisons on the same inputs.

- `whole` counts entirely missed values. `identifying` counts remaining
  letters and digits, excluding certain organization connectors.
  `uncovered` includes separators. `inexact` requires matching boundaries
  and type for an exact match.
- `excess` counts replaced UTF-16 units outside marks. `mixed` counts
  sensitive documents where a specifically annotated control was also
  touched. Only some generators annotate controls.
- `lost` and `gained` compare coverage inside marks. `damaged` and
  `restored` compare offsets outside marks. `visibleDamaged` and
  `visibleRestored` exclude terminal SGR commands used by these suites.
  The corresponding document counts count each affected case once.
- `differentOutputs` compares digests of the whole scrub result, including
  metadata. The final four columns identify cases, predictions and both
  sets of results in order. Regression probes with forbidden fragments
  have no complete annotation and contribute only their integrity checks
  and output comparisons.

## Reproduction

Use the [shipping prerequisites](shipping.md#reproduction), pinned Node
and local model files. Run the study scripts from `77a6882` with these
two archived engines. The [runner](../../scripts/studies/paired.ts)
computes predictions once per input and gives them to both engines.
The session cached the same predictions locally for reuse across trials.
To check a row, substitute the backend and suite from the CSV. Compare
the three sets of counters under `before`, `after` and `changes` and the
four digests. Both error and violation counts must be zero.

```sh
for rev in 042fbd5 af15b68; do
  dir=".benchmark/precision-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
LESHY_LOAD=unknown LESHY_RUN=precision-wasm-fresh \
  node --import ./scripts/record-timing.ts scripts/studies/paired.ts \
  wasm fresh .benchmark/precision-042fbd5 .benchmark/precision-af15b68
```

For the additional comparison, use `e675148` and `af15b68` as the two
revisions and select `highlight` or `terminal-symbols`. The latter
ran with fresh inference on all four model backends and with rules only.

We originally reran this procedure with the runner from `eb827c9` and
the engines at `042fbd5` and `e675148` on `wasm fresh`, `demo-wasm terminal-confirm`,
`desktop validation`, `demo fresh` and `rules widgets-confirm`. Every
field in the five rows reproduced. The final replay at `af15b68` kept
all five rows unchanged. We then repeated these five CLI runs with fresh
predictions, the runner at `ae89dab` and archived engines `042fbd5` and
`af15b68`. All 41 fields matched in each row.

The [timing protocol](timing.md)
classifies these overlapping runs as shared. We did not measure
interactive speed or choose a model based on elapsed time.
