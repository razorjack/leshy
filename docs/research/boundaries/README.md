# Can we correct GLiNER without new exposures or false alarms?

Keep the shipping GLiNER X-Small pipeline unchanged. One experimental
repair fully covered all 14 mentions that the [coordinate correction](../coordinates/README.md)
had made completely visible on two opened panels. It also replaced more
text in 119 already affected controls. The best small change expanded
30 partial matches with no additional visible units replaced. A later
[role audit](../extension/old-independent.csv) found that three were
placements of an organization classified as a person. It addressed
only one of the 14 regressions beyond the original level of protection.
Every policy that cleared control alarms and ran on all 17 suites
exposed marked text in at least one of them.

## What we compared

All comparisons use the shipping resolver and generator as the baseline.
The [protocol](../boundary-protocol.md) records the first screen at
`e776dc9` and five exploratory follow-ups. We saw failures before designing
each follow-up. We added stress cases along the way and replayed all
alternatives together at the end. Agreement with the earlier runs checks
reproducibility. Neither the new cases nor the two December panels are
blind evidence for a release decision.

The 17 suites contain 29,376 synthetic inputs. Many share a template,
spelling, rendering or incident. Counts describe these runs. They do
not estimate prevalence. The two panels each render 96 incidents with
matched controls, three placements and three formats. The tables here
sum formats **within** a panel. Use the plain, block and target rows in
the linked CSVs to separate them.

A whole miss has no marked letter or digit under any replacement. A
partial miss has some but not all covered. An alarm is a clean document
with at least one replacement. An unsafe document has an exposure under
the desktop scorer, which also checks for literal reappearance in output.
We compare marked UTF-16 offsets individually and count both directions
of change. Extra visible text includes spaces outside the annotation and
excludes styling commands. It measures potential collateral damage.

## Boundary repairs

| Panel                     | Pipeline     | Whole misses | Partial misses | New whole misses | Unsafe documents | Alarms added / cleared |
| ------------------------- | ------------ | -----------: | -------------: | ---------------: | ---------------: | ---------------------: |
| [Dec 20](independent.csv) | Original     |          593 |            736 |                0 |              609 |                  0 / 0 |
|                           | Aligned      |          181 |            149 |               11 |              208 |                42 / 19 |
|                           | Visible      |          126 |             87 |               10 |              144 |                77 / 60 |
|                           | Union        |          170 |            116 |                0 |              187 |                 42 / 0 |
|                           | Rescue       |          591 |            144 |                0 |              452 |                  0 / 0 |
|                           | Known person |          593 |            719 |                0 |              607 |                  0 / 0 |
| [Dec 21](sealed.csv)      | Original     |          268 |            581 |                0 |              551 |                  0 / 0 |
|                           | Aligned      |           86 |             61 |                3 |              118 |                27 / 48 |
|                           | Visible      |           30 |              3 |                7 |               24 |                96 / 61 |
|                           | Union        |           83 |             31 |                0 |               88 |                 27 / 0 |
|                           | Rescue       |          268 |             55 |                0 |              240 |                  0 / 0 |
|                           | Known person |          268 |            578 |                0 |              551 |                  0 / 0 |

**The grid and the lookup are separate interventions.** Alignment
changes only the word lookup on the original scores. Compacting also
changes the span grid and runs inference again. On [short shifts](dev.csv)
the two lost 58 and 60 marked units respectively, each across 20 inputs.
Compaction introduced one whole miss. Resolving unstyled text and
projecting the results back reduced whole misses from 777 to 18 but
introduced 268 control alarms. Taking the union retains much of the
recall gain, including disjoint matches, and carries their extra alarms.

**Rescue** starts with the original spans. It adds uncovered words
from overlapping aligned proposals of the same type and score before
resolver filtering. Equal scores are a proxy for common origin. It
also enlarges a detected fragment to a repeated, individually styled
person name when visible-text detection agrees on the complete name.
It keeps original protection in cases where a corrected proposal would
be rejected, including a company followed by a colon.

Of the 14 new whole misses, the original had six fully covered and eight
partially covered. On December 20 the supported additions alone left
three partial, all in one chat transcript with individually colored
names. Repeated-name extension completed those three. On December 21
all three were placements of one organization. The combined result
covered all identifying characters in the 14 at their source offsets.
This is a repair measured against known failures. It does **not** retain
most of alignment's gains on previously untouched mentions.

**The clean-document count hides additional replacements.** Rescue added
658 visible units across 87 December 20 controls and 262 across 32
December 21 controls. All already had an alarm. Another 48 and 21 units
were added on positives. In the [terminal suite](broad.csv) it replaced
370 additional visible units without repairing a single miss. Filling
gaps can also assign separate fake values to parts of the same name.
Unchanged mappings at unchanged endpoints cannot detect this.

**Known person** expands a single unlinked semantic person range only
when a same-score aligned proposal contains it, has a recognized given
name and has no competing overlap. It requires no additional model
inference. It repaired 10 partial mentions on short shifts, 17 on
December 20 and three on December 21. Across those 28 changed documents,
12 became safe under the desktop scorer. The other 14 suites had no
changed outputs. No observed marked position was lost or extra visible
text replaced. The 30 expanded ranges can change pseudonyms. Validate
repeat consistency, other languages and homonymous control names on new
data before considering a production implementation.

## False-positive experiments

An extra prompt appends four technical labels to the ordinary detector
list. It uses the same model on the visible text. The labels compete
during decoding. Their scores across prompts are uncalibrated.

| Policy           | Input                                           | Cleared alarms | New whole misses |
| ---------------- | ----------------------------------------------- | -------------: | ---------------: |
| Precision        | [Development incidents](broad.csv)              |            138 |                0 |
| Precision        | [Matched suppliers and controls](challenge.csv) |             35 |               15 |
| Strict           | Same matched pairs                              |             13 |                3 |
| Context          | [Sensitive captions](caption.csv)               |             14 |                9 |
| Two cues         | [Two UI labels on one line](pair.csv)           |             10 |                6 |
| Command grammar  | [Command palette](palette.csv)                  |              1 |                2 |
| Lowercase ending | [Short shifts](dev.csv)                         |             53 |                0 |
| Lowercase ending | [Address endings](tails.csv)                    |              1 |               21 |
| Guarded ending   | Short shifts                                    |             38 |                0 |
| Guarded ending   | Address endings                                 |              0 |                0 |
| Guarded ending   | [Place names and homonyms](locations.csv)       |             16 |                1 |

A caption can display a customer name. In the two-cue test the displayed
line stays identical while a preceding sentence specifies whether the
label came from a person or from translation resources. The second
technical cue still allowed five previously safe documents to become
unsafe. Even the existing command grammar can match a trading name.

**A prediction outside the populated grid can still cover sensitive
text.** For an unchanged single window each ESC consumes a word position
without emitting tokens in this model. A prediction ending beyond the
number of remaining words cannot be read at that endpoint in the aligned
lookup. Dropping such address predictions cleared 24 December 21 alarms
but introduced 77 whole misses in the address-ending suite. The guarded
version required one lowercase word followed by a period, a technical
vote and no overlapping ordinary visible proposal or identity vote. In
a color-prefixed `DEBUG versandt nach mobile.` the city still became
visible. The original address score was 0.417 and the technical score
was 0.537. These two readings share weights and are not independent.

### Could a higher technical score alone be enough?

The [last check](../boundary-protocol.md#threshold-check) extended the
development sweep to every suite. At 0.8 the rule cleared two alarms in
the supplier challenge, one in history and one in captions. It also
exposed a whole mention in the two-cue test. At 0.9 it changed nothing.
The counts below are checksums across correlated renderings. They are
not pooled estimates of the probability of a disclosure.

| Minimum score | Required lead over original | Alarms cleared | New whole misses |
| ------------: | --------------------------: | -------------: | ---------------: |
|          0.25 |                        None |          1,005 |              241 |
|          0.40 |                           0 |            582 |              102 |
|          0.50 |                        0.05 |            358 |               72 |
|          0.60 |                        0.10 |            184 |               29 |
|          0.70 |                        0.10 |             94 |               16 |
|          0.80 |                        0.10 |              4 |                1 |
|          0.90 |                        0.10 |              0 |                0 |

## Reading the evidence

[Capture](../../../scripts/studies/boundary-capture.ts) verifies the
original decoding against the saved logits before changing boundaries.
[Contrast](../../../scripts/studies/boundary-contrast.ts) caches votes
by visible input. [Replay](../../../scripts/studies/boundary-screen.ts)
uses a temporary copy of the generator with pre-resolved spans. It checks
source slices and overlap, compares every 97th original result against
the ordinary engine and requires the complete aligned output digest to
match the previous audit on both December panels. The pilot has one
existing blanket replacement. No alternative introduced a new integrity
failure or changed the ordered styling commands.

The [policies](../../../scripts/studies/boundary-policy.ts) apply after
resolution. In the tables `paired` combines add and strict, `combined`
applies agreement after context, `together` combines two cues and supported,
and `narrow` combines known and command. `selective` applies lower, known
and repeat. `guardedKnown` applies guarded and known. The unqualified
`veto` accepts any address shape. Numeric suffixes name development
thresholds. The technical sweep ran on all suites. The addition and
joint grids ran only on the four development suites. See the [five follow-ups](../boundary-protocol.md#exploratory-follow-up)
for their order and the [case generators](../../../scripts/studies/boundary-challenge.ts)
for the constructed ambiguities.

- Use `group=all` once per suite. The two panel files also give each
  format separately. No compact scores exist for the archived panels.
- `whole` and `partial` use source ranges. `desktop` and `newDesktopWhole`
  include the output-literal check. `clearedWhole` includes partial
  recoveries. `fullRecovery` and `repairedPartial` require full coverage.
  `alignedLossCovered` and `alignedLossPartial` follow only mentions
  newly missed in full by alignment, under the named alternative.
- `lost` and `gained` compare marked units at identical offsets. `excess`
  counts all unmarked visible units replaced. `damaged` and `restored`
  count newly replaced and newly untouched units separately. `mixed`
  counts positives with any excess. `damagedControls` and
  `damagedPositives` count documents with new excess anywhere.
- `changed` counts differing output strings. `fixed` counts ranges with
  unchanged endpoints and `churn` counts changes to their type or fake.
  `expanded` counts ranges covered by one larger replacement.
  `resegmented` requires multiple covering ranges. `newRanges` counts
  additions disjoint from all original replacements.

## Reproduction

Run `npm run test -- tests/boundary-results.test.ts tests/boundary-study.test.ts`
for arithmetic, regression and policy checks without model files or
private inputs. For full replay use Node 24.18.0, the root install and
local GLiNER X-Small assets. This was an accuracy experiment on a shared
M1 Pro. Native ONNX used four threads for capture and three for the extra
prompt. The December captures and prompts used WebAssembly. Prompt
inference used six threads there. We did not measure interactive
performance or packaged Electron behavior.

Run from the root in Bash. Capture files are exclusive. Use a fresh
directory and keep captures, predictions and the private panel local.

```bash
set -eu
mkdir -p .benchmark
d=$(mktemp -d .benchmark/boundaries.XXXXXX)
export LESHY_LOAD=shared
run_study() {
  local name=$1 study=$2
  shift 2
  LESHY_RUN="boundary-$name" node --import ./scripts/record-timing.ts \
    "scripts/studies/boundary-$study.ts" "$@"
}
batch() {
  local name=$1
  shift
  run_study "$name-native" capture "$d/$name.jsonl" "$@"
  run_study "$name-labels" contrast "$d/$name-votes.jsonl" "$@"
  run_study "$name-all" screen "$d/$name.jsonl" "$d/$name.csv" "$d/$name-votes.jsonl" "$@"
  diff -u "docs/research/boundaries/$name.csv" "$d/$name.csv"
}
batch dev shift-short pilot painted transfer
batch broad incidents develop history terminal variable
batch challenge challenge
batch caption captions
batch pair pairs
batch palette palette
batch tails tails
batch locations locations
```

For the December panels, use the [coordinate capture recipe](../coordinates/README.md#verification-and-reproduction)
to make one `pair.jsonl` per panel. Set `DEC20` and `DEC21` to the respective
paths. Only the latter requires the original `LESHY_SEALED_PANEL`.
Continue in the same shell and omit the last line for public-only replay.

```bash
panel() {
  local name=$1 file=$2
  run_study "$name-labels" contrast "$d/$name-votes.jsonl" "$name"
  run_study "$name-all" screen "$file" "$d/$name.csv" "$d/$name-votes.jsonl" "$name"
  diff -u "docs/research/boundaries/$name.csv" "$d/$name.csv"
}
panel independent "$DEC20"
panel sealed "$DEC21"
```

The original runs shared the visible-text cache across dev and broad,
and across the two December panels. The commands separate the caches
for selective replay. A different backend or environment may change
predictions. Inspect differences before attributing them to a policy.
