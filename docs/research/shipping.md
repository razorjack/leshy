# Redaction in the shipping pipelines

We changed the shared engine while keeping the default desktop model
(GLiNER X-Small), website demo (Newmean Small), weights and thresholds
fixed. All examples are synthetic. The [results](shipping.csv) compare
the starting engine at `86b61df` with checkpoints in local development.
The main tables use native CPU inference in Node. A separate
[worker comparison](#checking-the-production-workers) measures the
built apps. Neither experiment measures interactive speed or the
prevalence of these problems in user documents.

## December 18 comparison

The candidate `3f3e7aa` improves coverage on the published benchmark and
the main validation set. It also changes more technical text on the
[separate transfer check](transfer.md). That precision cost is the main
reason to test more controls before a release. Neither model default
changed.

| Main validation, 2,505 documents           | Desktop start | Desktop candidate | Demo start | Demo candidate |
| ------------------------------------------ | ------------: | ----------------: | ---------: | -------------: |
| Whole misses out of 4,077 marks            |           213 |                91 |        811 |            570 |
| Documents with identifying characters left |           273 |               139 |        955 |            727 |
| Identifying characters left                |         3,115 |             1,329 |     13,688 |         10,102 |
| Clean documents changed out of 612         |           223 |               158 |        257 |            191 |
| Excess UTF-16 units replaced               |         4,526 |             3,584 |      3,138 |          2,669 |

We used validation repeatedly. On 9,216 separate, deliberately difficult
transfer documents, both pipelines still had fewer whole misses. Clean
alarms increased by 163 on desktop and 208 in the demo among 2,304 controls.
Many were role labels in slots that can hold people. Both comparisons
matter because their controls exercise different failure modes.

We reran both models and rules with fresh inference where applicable.
Every final output digest and score matched the cached replay on the
main, context, neighbor and encoding sets. Aggregate prediction digests
on the main sets were also identical between the starting engine and
the candidate. The cache supported development decisions only. The
[long-log](observations.md#replaying-the-same-edits-after-the-log-changes)
and [actor](observations.md#a-field-rule-can-improve-both-spellings-while-widening-the-gap-between-them)
studies identify their own checkpoints.

## Checking the first website benchmark

We ran the [edition one scorer](../../scripts/benchmark/score.ts) on the
original and fresh test sets using the shipping settings. The starting
engine reproduced **every published shipping count** on the 600-document
fresh set. This comparison leaves [edition one](../evaluation/v1/README.md)
unchanged. We did not recalibrate cutoffs or compare all eleven models.

| Fresh set, 810 marks                       | Desktop start | Desktop candidate | Demo start | Demo candidate |
| ------------------------------------------ | ------------: | ----------------: | ---------: | -------------: |
| Fully covered                              |           739 |               775 |        661 |            696 |
| Partially covered                          |            70 |                35 |         56 |             33 |
| Untouched                                  |             1 |                 0 |         93 |             81 |
| Correct type and exact bounds              |           614 |               658 |        602 |            642 |
| Clean documents changed out of 180         |            96 |                96 |         60 |             60 |
| Documents with any uncovered part          |            71 |                35 |        143 |            109 |
| Documents with identifying characters left |            12 |                 1 |        140 |            109 |

The last row comes from the current privacy scorer. Edition one counts
every uncovered code unit, including separators. One desktop document
still had identifying characters visible even though no marked value
was entirely untouched. On the 1,920-document original set, desktop
coverage held steady at 2,674 of 2,760 fully covered marks. Demo coverage
increased from 2,522 to 2,557. The [full comparison](edition-one.csv)
includes both scoring conventions and the rules-only reference.

## Checking the production workers

We sent the same synthetic inputs through the built desktop worker in
Electron and the demo worker in Chromium. Both reproduced the full
coverage totals on the 600 fresh documents at both revisions. On
validation, the desktop worker improved by a similar amount to the
native pipeline, with some differences on individual documents.

| Validation, 2,505 documents                | Electron start | Electron candidate | Demo start | Demo candidate |
| ------------------------------------------ | -------------: | -----------------: | ---------: | -------------: |
| Whole misses out of 4,077 marks            |            209 |                 88 |        811 |            570 |
| Documents with identifying characters left |            268 |                136 |        955 |            727 |
| Clean documents changed out of 612         |            218 |                156 |        257 |            191 |
| Excess UTF-16 units replaced               |          4,453 |              3,541 |      3,138 |          2,669 |

The [paired comparisons](renderer.csv) measure runtime differences
within each revision. In the candidate, one validation document
passed the native privacy check but failed in Electron. Four changed
in the opposite direction. The [runtime study](observations.md#matching-benchmark-totals-can-hide-different-redactions-across-runtimes)
describes the WebAssembly control and reproduction commands.
The independent transfer comparison used native inference only.

## What the counts mean

- `whole` counts marked occurrences with all their identifying characters
  visible. A partly masked name can still identify someone. Check
  `unsafeDocuments` for documents with any such characters remaining.
- `falseAlarms` counts changed documents among the `cleanDocuments` controls.
  `excess` counts UTF-16 code units replaced outside all marked spans across
  both clean and sensitive documents. A lower alarm count can coexist with
  more damage in sensitive documents.
- `inexact` requires the right type and both boundaries. An inexact replacement
  can still cover all identifying characters. See the [scorer](../../scripts/climb/score.ts)
  for punctuation, repeated values and organization connectors.
- `violations` includes invalid JSON, broken offsets, instability on a second
  scrub and surviving regression fragments. The scorer skips coverage
  accounting on failed integrity checks. The baseline desktop development
  score excludes one such document.

## How we used the samples

The [main corpus](../../scripts/race/corpus.ts) has 6,496 development and
2,505 validation documents. We inspected development errors, replayed
the same predictions after engine changes and used aggregate validation
results repeatedly to reject regressions. We also compared individual
whole misses and integrity failures by hashed identifier, so a net gain
could not hide a new whole exposure. Validation results reflect selection.
The protected final evaluation is separate.

The [context probes](../../scripts/studies/contexts.ts) pair personal names
with operational labels across 12 layouts. They vary case and Unicode
normalization, preserving distinct spellings only. Of 2,628 documents,
960 have no marked value. A technical label next to an email address is
still a sensitive document. Replacing the label there increases excess
without triggering a clean alarm.

These probes caught a regression that the main controls missed. At
`4fc4a77` desktop whole misses on the probes had fallen from 300 to 85,
but clean alarms had risen from 525 to 685. We then used the probes for
development. Matching complete operational labels, respecting field
boundaries and using adjacent replies reduced the counts to 58 and 169
at `4ec805f`. These layouts reuse the same names, so they are not
independent trials.

At the same checkpoint the desktop pipeline left 101 of 4,077 validation
occurrences fully visible, down from 213. Documents with identifying
characters remaining fell from 273 to 160. The demo went from 811 to 663
whole misses, but replaced 47 additional UTF-16 code units outside the
marked spans. Clean alarms stayed at 223 of 612 on desktop and 257 of 612
in the demo. Improvements on development controls did not carry over to
validation controls.

## Changes and rejected alternatives

- Preserve JSON escapes at both ends of a semantic span. Keep directory
  escapes under the directory parser's control.
- Use record type, paired keys, role fields and neighboring chat turns to
  recognize names. Restrict display hints to personal records. Treating
  every display string as a name also changes widget labels.
- Preserve the method and exception class in a stack trace. Suppressing
  the entire call hid personal arguments. See the
  [indentation experiment](observations.md).
- Preserve complete operational phrases in ambiguous role fields. Matching
  only the first word as a login still changed clean controls. Do not apply
  that exception to explicit personal names or companies.
- Keep nonempty model spans when copying across repeated numeric fields.
  Combining predictions from multiple representative lines remains an
  experiment because of its false alarms.

Additional changes through `3f3e7aa` recognize relationships between
people and companies, respect delimiters around names and service labels,
and retain log metadata inside broad model spans. The engine inspects
quoted fields within serialized messages before their boundaries are
lost. Existing replacements can change for [form spaces and decomposed
addresses](../adr/0002-consistency-derivation.md#canonically-equivalent-addresses).
The address detectors retain source offsets even when a combining mark
takes an extra code unit.

## Reproduction

Use the repository's pinned Node version, installed dependencies, desktop
model and verified demo assets. Run from the repository root with the
[timing protocol](timing.md). The runner reports only aggregate counts
and SHA-256 digests of the cases, predictions and per-document scrub
digests in order. It aborts on missing inference. The commands below
use the same scoring code for both engines. The staged source directories
are disposable and contain no user data.

```sh
for rev in 86b61df 4ec805f 3f3e7aa; do
  dir=".benchmark/shipping-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive 3f3e7aa scripts tests/fixtures | tar -xf - -C "$dir"
  for model in desktop demo rules; do
    for suite in main contexts; do
      LESHY_RUN="shipping-$rev-$model-$suite" LESHY_LOAD=unknown \
        node --import ./scripts/record-timing.ts "$dir/scripts/studies/shipping-score.ts" "$model" "$suite"
    done
  done
done
```

To reproduce [the historical comparison](edition-one.csv), use the same
two staged endpoint directories. The runner checks the corpus hashes
before scoring. Its output goes to standard output. The original published
files stay in place.

```sh
for rev in 86b61df 3f3e7aa; do
  for model in desktop demo rules; do
    LESHY_RUN="edition-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts ".benchmark/shipping-$rev/scripts/studies/edition-one.ts" "$model"
  done
done
```

All timings from this session are provisional. Several CPU runs
overlapped and the recorder also observed high system load. The local
conditions index and raw samples are kept under `.benchmark/timings/`.
For speed comparisons, use the [quiet rerun protocol](timing.md).

## Regression panel through `4471394`

We replayed the 55 suites in [service-pairs.csv](service-pairs.csv)
at `a78653c` and `4471394`. All 275 corpus, prediction and baseline
output digests agreed with the earlier panel's corresponding corpus,
predictions and final outputs. Each configuration sees the same 386,633
rows. They include near duplicates and repeated template families.
The [paired counts](session-audit.csv) describe a regression check.
The newer [Node](node-records.md), [ticket](ticket-scope.md) and
[writing system](script-references.csv) probes are outside this panel.

| Configuration       | Suites changed | Outputs changed | Marked units gained | Unmarked units newly masked | Unmarked units restored |
| ------------------- | -------------: | --------------: | ------------------: | --------------------------: | ----------------------: |
| Desktop WebAssembly |             18 |           1,277 |                 766 |                         437 |                      24 |
| Demo WebAssembly    |              4 |              97 |                   2 |                           5 |                       0 |
| Rules               |              2 |              83 |                   0 |                           0 |                       0 |
| Desktop native      |             17 |           1,277 |                 769 |                         440 |                      12 |
| Demo native         |              4 |              97 |                   2 |                           5 |                       0 |

No marked source unit lost coverage. No new clean alarm or newly
touched mixed control was recorded. Counts of wholly missed occurrences
and unsafe documents stayed constant. Neither of the two published
benchmark suites changed any output. The extra masking counts UTF-16
units, including combining marks in already touched characters. See
the [character study](script-boundaries.csv) for the distinction.
A changed output digest includes replacement metadata and leftovers.
The cases with forbidden fragments have no complete gold annotations
and are excluded from offset deltas.

To reproduce, archive `src/core` and `leshy.config.ts` at each endpoint
as in the [Node study](node-records.md#reproduction). For every backend
and suite in the CSV, run the [paired runner](../../scripts/studies/paired.ts)
from `4471394` with that backend, suite and the two directories in
chronological order. Check the corpus and prediction digests before
comparing `changes` and the two summaries. Timings are under shared load.

## Checking the field and printer repairs in the built apps

At `3c8f04b`, the Electron and Chromium workers each reproduced the
Node WebAssembly result digest on every panel, including replacement
metadata and leftovers. Each app processed 9,440 synthetic rows. All
checks used real local model inference. The desktop and demo use
different models. The [paired counts](printer-workers.csv) compare
each worker with native inference of its own model on the same engine.

| Panel              |  Rows | Desktop outputs differing from native | Desktop unsafe, native → worker | Demo unsafe, native → worker |
| ------------------ | ----: | ------------------------------------: | ------------------------------: | ---------------------------: |
| Localized transfer | 2,880 |                                    29 |                         85 → 83 |                      80 → 80 |
| Name or action     | 2,160 |                                    40 |                         18 → 19 |                    167 → 167 |
| Name or message    | 2,160 |                                    18 |                           0 → 0 |                        0 → 0 |
| Node transfer      | 2,240 |                                   155 |                           0 → 0 |                        0 → 0 |

Unsafe counts documents with at least one uncovered identifying
letter or digit. The [localized field study](localized-fields.md)
also counts uncovered spaces and punctuation. This is why it reports
90 incomplete desktop names on transfer while the worker reports 83
unsafe documents. Three transfer records became safe in Electron
and one became unsafe. A second newly unsafe record was in the
name-or-action panel. The demo matched native outputs throughout.

On the [Node panel](node-records.md), 27 clean documents gained a
desktop alarm and 21 lost one, moving the total from 518 to 524 out
of 1,120. On the message controls the total stayed at 954 of 1,080
despite three changes each way. Both panels still have frequent false
alarms. They deliberately put technical values in ambiguous positions.

### Reproduction

At `3c8f04b`, install the local renderer test dependencies, models and
browser as in the [development guide](../development.md). Run from the
project root. Electron used a temporary profile. Chromium served only
the local demo build through intercepted requests.

```sh
unset ELECTRON_RUN_AS_NODE
npm run desktop:build
npm run demo:build
for model in desktop demo; do
  for suite in localized-transfer field-continuations field-readings node-transfer; do
    LESHY_LOAD=unknown LESHY_RUN="fields-$model-$suite" node --import ./scripts/record-timing.ts e2e/renderer-study.ts "$model" "--$suite"
  done
done
```

For Node WebAssembly use `wasm` and `demo-wasm` with the field and
printer reproduction commands, using `3c8f04b` as the candidate.
The renderer's `field-continuations` corresponds to the paired runner's
`localized-continuations`. Compare the corpus and output digests.
All eight runs shared the machine with other jobs. They establish
output agreement here and provide no interactive speed estimate.

## Verifying name and continuation fields in the built apps

At `02673ab`, all 19,816 results per app matched the corresponding
Node WebAssembly replay, including replacement metadata and leftovers.
This [worker comparison](field-workers.csv) covers the name, company
and continuation changes through `8efce69`. It predates the standalone
list repair. Native demo inference matched Chromium throughout. The
desktop differences below compare native GLiNER X-Small with Electron
on the same engine.

| Panel               |   Rows | Different output strings | Newly unsafe in Electron | Became safe in Electron |
| ------------------- | -----: | -----------------------: | -----------------------: | ----------------------: |
| Accents             |  4,608 |                       97 |                        7 |                       9 |
| Bare fields         |  2,536 |                       42 |                        6 |                       5 |
| Company references  |    384 |                        3 |                        1 |                       1 |
| Empty assignments   | 11,520 |                        4 |                        0 |                       0 |
| Continuation values |    384 |                        0 |                        0 |                       0 |
| Preserve controls   |    384 |                        0 |                        0 |                       0 |

Both desktop runtimes left 101 company reference documents unsafe.
One document became unsafe and a different one became safe. On the
accent panel, the desktop alarm count increased from 674 to 677.
Thirteen clean records gained an alarm and ten lost one. The zero
unsafe count for desktop empty assignments coexists with 1,312 clean
alarms in both runtimes. The demo left four documents unsafe there.

For reproduction, follow the [build steps above](#checking-the-field-and-printer-repairs-in-the-built-apps)
at `02673ab`. Use `accents-transfer`, `bare-transfer`, `bare-references`,
`empty-transfer`, `continuation-values` and `preserved-continuations` as
renderer suite names. Use `bare-lines-transfer`, `empty-lines-transfer`
and `continuation-preserve` for the second, fourth and sixth suites
in the paired Node runner. The other names match. Compare with
`wasm` and `demo-wasm` using the same engine. The workers used a warm
cache across consecutive rows within each suite. The machine was
under shared load. No speed comparison is intended.

## Full regression panel through the name list change

Across the [same 55 suites](#regression-panel-through-4471394) and
386,633 rows per configuration, the desktop WebAssembly pipeline
changed 1,597 results between `a78653c` and `61f546e`. Only 24 suites
changed at all. The other configurations saw fewer changed outputs.
All five gained marked coverage without losing any previously covered
marked position, introducing a newly unsafe document or adding a
clean alarm. An unsafe document has at least one uncovered identifying
character under the [scorer](../../scripts/climb/score.ts). This also
checks literal reappearance. It does not measure indirect disclosure
through linked replacements.

| Configuration       | Changed results | Unsafe before → after | Whole misses removed, net | Clean alarms before → after | Marked units gained |
| ------------------- | --------------: | --------------------: | ------------------------: | --------------------------: | ------------------: |
| Desktop WebAssembly |           1,597 |       21,127 → 20,963 |                        38 |             15,030 → 14,990 |               2,028 |
| Demo WebAssembly    |             330 |       57,201 → 57,158 |                        40 |               8,518 → 8,517 |                 438 |
| Rules               |             387 |     108,731 → 108,427 |                        53 |               2,045 → 2,045 |               3,220 |
| Desktop native      |           1,595 |       21,120 → 20,956 |                        36 |             15,020 → 14,980 |               2,025 |
| Demo native         |             330 |       57,201 → 57,158 |                        40 |               8,518 → 8,517 |                 438 |

Of the 164 newly safe desktop WebAssembly rows, 148 came from the two
terminal suites. All 43 demo improvements came from those same suites.
Do not use the imbalance of these synthetic families to estimate
benefits for typical users. The 600-document `fresh` panel had no
changed output on any backend. On the 1,920-row `original` panel, the
number of inexact spans fell by one on desktop and four on demo,
with no change to document safety. The published edition is unchanged.

Each configuration newly masked 172 units of terminal style sequences.
The spans include those sequences and the generated output retains
them. No terminal style changed. These account for the newly touched
mixed controls on 49 desktop and rules rows and 48 demo rows. Apart
from style sequences, newly masked unmarked units stayed at the
earlier counts of 437 for desktop WebAssembly, 440 for desktop native,
five for each demo and zero for rules. Desktop WebAssembly restored
122 unmarked units and demo restored two. See the [letter-boundary
study](script-boundaries.csv) for why unmarked characters can include
parts of an already masked grapheme.

### Audit trail

Use the [initial table](session-audit.csv) with the 36
[replacement rows](session-audit-final.csv) keyed by backend and
suite. The replacements contain complete comparisons with `a78653c`.
Do not add them to the earlier counts. For a direct reproduction, run
the paired runner at `61f546e` with that baseline and `61f546e` as
the two endpoints. Corpus and prediction hashes must match the earlier
table. These runs used the existing synthetic predictions and shared
machine load.

We verified the complete output digest of each endpoint, including
metadata and leftovers. The full comparison through `0dcb17b` supplied
239 unchanged rows whose output digests and summaries matched
`8efce69`. We replayed the other 36 from `a78653c` to `8efce69`
and checked both endpoint digests. Finally we screened every source
for at least two copies of the same spaced slash, hyphen or middle
dot, a necessary condition for the [list change](separators.md#accepted-scope).
None of the 146 eligible rows per backend changed at `61f546e`.
