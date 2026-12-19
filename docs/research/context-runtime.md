# Does suffix sensitivity transfer between inference runtimes?

## Protocol before the WebAssembly comparison

Use the [matched suffixes](matched-context.md) and engine at `c66c238`.
Keep the 1,536 targets in their original order, with all 32 conditions
and the repeated first condition. The native eleven-model comparison
prompted this follow-up. It uses benchmark adapters and calibrated
score floors. Here, run the two [shipping configurations](shipping.md)
with their own thresholds and decoding, once with native ONNX and once
with single-threaded WebAssembly in Node. Do not compare benchmark
floors against shipping thresholds as though only the runtime changed.

Compare each pair of decisions at the same target and suffix. Report the
number of masks that differ, full-to-empty reversals, and correctness
changes in each direction. Also count targets for which the two runtimes
disagree on whether any of the 32 suffixes changes the mask. Report
stability for each runtime on the identical repeat. Exclude that repeat
from the paired rates. Separate decoded masks from replaced masks and
technical targets from identities.

For changes in the final mask, distinguish a changed raw mask from
different scores on identical spans. If the ordered offsets, types and
detectors of every decoded span coincide, transplanting all scores makes
the two inputs to the resolver identical. Count that case separately
from changes in span geometry outside the target or in the labels on
the target. A raw mask can stay constant even if a span boundary changes.

Rows from the same layout, target or suffix share evidence. Report
distinct affected targets, roles and layouts, including null results.
Do not infer prevalence or interactive performance. The workers, browser,
Electron and UI are outside this comparison.

## Results

The [paired counts](context-runtime.csv) include 49,152 suffix conditions
for each model. We compare native to WebAssembly, so a correction means
only WebAssembly matched the intended target mask. A regression means
only native matched it. Two different partial masks can both be wrong.

| Model and stage  | Mask differences | Targets affected | Corrections | Regressions | Full to empty | Empty to full |
| ---------------- | ---------------: | ---------------: | ----------: | ----------: | ------------: | ------------: |
| Desktop decoded  |              145 |               80 |          65 |          61 |            59 |            55 |
| Desktop resolved |              154 |               78 |          79 |          72 |            75 |            71 |
| Demo decoded     |                0 |                0 |           0 |           0 |             0 |             0 |
| Demo resolved    |                0 |                0 |           0 |           0 |             0 |             0 |

Desktop made 6,875 final errors in native inference and 6,868 with
WebAssembly. Of the 154 final differences, **only nine** also had a
different decoded target mask. Another nine had the same decoded
mask at the target but different ordered predictions somewhere in the
document, ignoring scores. The other **136** had the same ordered span
boundaries, detector IDs and types throughout. Since the engine receives
only those fields and scores from inference, the scores account for
those final differences.

The desktop differences occurred in 13 of 16 layouts. Technical labels
accounted for 127 conditions on 63 targets. Everyday words used as
personal names accounted for the other 27 conditions on 15 targets.
The three layouts with no final differences were the explicit actor
field, timestamped chat and approval handoff. No ordinary personal or
business target differed after resolution. The synthetic annotation
decides how to read ambiguous terms. Runtime disagreement itself needs
no such label.

### Does the sensitivity finding replicate?

Of the 1,536 desktop targets, 112 changed final mask across suffixes on
both runtimes. Six changed only on native and three only on WebAssembly.
For decoded masks the corresponding counts were 126, six and five. Both
demo runtimes agreed on all 350 targets with varying decoded masks and
224 with varying final masks. Every identical repeat reproduced the
target mask at both stages. This supports a distinction between
sensitivity to a changed suffix and disagreement between runtimes on
the same input. It does not imply bitwise equality of demo scores.

### Reproduction

Use the local toolchain and model assets in the project root. Compare
the corpus and decision digests on the `raw/all` rows. The decision
digest includes the repeats and hashes of the complete predictions.
The runs shared CPU time with other work. Follow the [timing
protocol](timing.md) for a separate performance comparison.

```sh
root=$(mktemp -d .benchmark/runtime.XXXXXX)
git archive c66c238 src/core scripts leshy.config.ts | tar -xf - -C "$root"
git archive f2f2b77 scripts/studies/matched-study.ts scripts/studies/matched-metrics.ts | tar -xf - -C "$root"
git archive 2b7b6b7 scripts/studies/context-runtime.ts | tar -xf - -C "$root"
for model in desktop demo; do
  LESHY_LOAD=unknown LESHY_RUN="context-runtime-$model" node --import ./scripts/record-timing.ts "$root/scripts/studies/context-runtime.ts" "$model"
done
```

## Follow-up protocol for score changes

This follow-up uses the same desktop outputs after seeing the counts.
For each score-only disagreement, exchange one score at a time in each
direction. Count how often the same single change reproduces the opposite
decision both ways. Separate predictions overlapping the target from
those elsewhere. For each such score, test the corresponding standalone
detector cutoff directly, just below and exactly at the boundary, with
the remaining scores held fixed. Record failures as well as successes.

Then vary just the standalone organization cutoff across 0.40, 0.45,
0.475, 0.49, 0.50, 0.51, 0.525, 0.55 and 0.60. Keep the decoded
predictions fixed and repeat the paired comparison for all suffixes.
Count disagreements that disappear and new ones that arise, along
with newly exposed marked targets and newly masked technical targets
on each runtime. This tests whether moving a threshold removes
disagreement or moves it to other examples. It cannot select a
shipping threshold on this panel.

## What changed when we exchanged scores?

In all 136 score-only disagreements, exchanging exactly one prediction's
score reproduced the other runtime's final mask in both directions.
Each decisive prediction overlapped the target. None of the other 146
individual score changes reproduced the opposite decision in either
direction. The [individual interventions](runtime-swaps.csv) cover 72
distinct targets. Suffix numbers are zero-based, in
[generator order](../../scripts/studies/matched-context.ts).

For 130 conditions the decisive prediction was an organization crossing
0.50. The other six were addresses crossing 0.40. With either runtime's
remaining scores, setting that score to the cutoff reproduced the
higher-score result. Setting it to the cutoff minus `1e-8` reproduced
the lower-score result. This directly tests the resolver's decision
boundary. The observed absolute differences had median 0.03376 and
ranged from 0.00707 to 0.15555. These differences are conditional on a
changed decision. The experiment cannot identify their numerical cause.

### Moving the cutoff

The [cutoff sweep](runtime-cutoffs.csv) compares each policy with the
default 0.50 on the same 49,152 conditions. Removed and introduced
refer to disagreements between the two runtimes. The last two columns
count changes to WebAssembly coverage relative to the default. Each
condition counts once if even one target unit changed in that direction.

| Cutoff | Disagreements | Removed | Introduced | Personal coverage gained / lost | Technical masking added / removed |
| -----: | ------------: | ------: | ---------: | ------------------------------: | --------------------------------: |
|   0.40 |           118 |     134 |         98 |                         135 / 0 |                           730 / 0 |
|   0.45 |           135 |     120 |        101 |                          77 / 0 |                           389 / 0 |
|  0.475 |           145 |      95 |         86 |                          45 / 0 |                           196 / 0 |
|   0.49 |           146 |      52 |         44 |                          18 / 0 |                            71 / 0 |
|   0.50 |           154 |       0 |          0 |                           0 / 0 |                             0 / 0 |
|   0.51 |           153 |      42 |         41 |                          0 / 15 |                            0 / 69 |
|  0.525 |           128 |     100 |         74 |                          0 / 31 |                           0 / 202 |
|   0.55 |           127 |     127 |        100 |                          0 / 55 |                           0 / 396 |
|   0.60 |           144 |     138 |        128 |                          0 / 92 |                           0 / 810 |

Moving the cutoff to 0.51 reduced the disagreement count by one while
changing which conditions disagreed in 83 cases. Moving it to 0.40
gave the lowest disagreement count and the largest increase in
technical masking. The business targets never changed. Every personal
change was on an everyday name in the ambiguous group. Organization
predictions can cover people when the predicted type is wrong. The
study measures coverage, not whether the generated replacement has
the right type. We retained the original cutoff.

For reproduction use the same staged directory as above. The
[follow-up runner](../../scripts/studies/runtime-cutoffs.ts) repeats
the baseline including identical repeats, then compares the nine
policies on non-repeat conditions. Check `baseline.decisions` against
the original desktop digest and `masks` against the 0.50 aggregate row.

```sh
git archive 5a10e01 scripts/studies/matched-study.ts scripts/studies/context-runtime.ts scripts/studies/runtime-cutoffs.ts | tar -xf - -C "$root"
LESHY_LOAD=unknown LESHY_RUN=desktop-cutoffs node --import ./scripts/record-timing.ts "$root/scripts/studies/runtime-cutoffs.ts"
```
