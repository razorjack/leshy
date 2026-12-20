# A blinded desktop comparison

## Protocol · December 20, before inspecting transfer data

The decision is whether to switch the desktop default from GLiNER
X-Small to Nym Small. The secondary question is whether changing the
semantic input reverses the order on the same documents. Use the
[previous criteria](desktop-choice.md#decision-protocol--december-20-before-the-comparison)
and start from `dd85533`. Keep both campaign finals closed. The
earlier incident and variable panels are regression checks only.

### Development

The [shift panel](../../scripts/studies/shift.ts) crosses 24 people and
24 technical controls with eight templates, three context placements
and five styles. The first-word style splits each positive into two
marks. Compare unsafe documents across styles, and whole occurrences
only within the same style. This is a designed stress test. It is
available for tuning. Do not select candidates on transfer results.

Investigate the treatment of semantic spans that include a terminal
reset or an internal style change. Compare additions against the
unchanged raw pipeline. Keep complete styling commands in order.
Reject a shipping change on any lost marked position, new clean alarm,
new damage to unmarked visible text, integrity failure or unexplained
change to an existing pseudonym. Count changed outputs and both
directions of each transition. Keep exploratory trade-offs separate
from proposals that satisfy those criteria.

### Transfer

A separate author in a fresh context has instructions to write paired
synthetic incidents and controls without reading Leshy code, earlier
examples or results. The author knows the broad subject areas and
that we will vary style and context. Obtain a file digest before
opening the panel. Freeze the pipelines before reading the file or
measuring any of its examples. This separates authorship within one
model family. It cannot establish performance on user documents.

Cross every pair with three placements (alone, early and late in a
longer log) and three representations (plain, styled incident block,
styled values). In the last condition the author marks technical
values in controls as well as identities in positives. This provides
boundary information. Report the conditions separately. Use the same
synthetic filler for paired rows. Count authored incidents separately
from renderings and repeated names.

Compare the shipping worker and the trial 147 Nym policy in Electron.
Verify output parity when replacing the experimental worker with the
one supporting overrides, cancellation and fallback. Never count
fallback as model success. For the article, give the models the same
text without color commands and project detections back onto the
unchanged original. Hold the resolver fixed. Report any order reversal
on whole misses and whether it also occurs on unsafe documents.
Keep any later analysis of specific failures descriptive.

Report whole misses first, then unsafe documents, surviving words,
clean alarms, damage to mixed inputs and newly lost or recovered
occurrences. Stratify by position, style, scenario family and entity
type. Check sensitivity to excluding each family. Require comparable
protection, no unexplained recurring exposures, a clear preservation
advantage, production behavior and a quiet performance replication
before switching. A pooled lead on an arbitrary mix is insufficient.
Do not publish an article as part of this session.

## Sealed material

The independent author returned 96 incident pairs with 229 personal or
organization marks and 229 matched technical highlights. We recorded
the SHA-256 of the file before opening it
(`227694c2706d994aee79116ade6a457454c3e871aa9598facfba4ff9140707b8`).
The [loader](../../scripts/studies/transfer-panel.ts) checks the digest
after parsing so formatting the JSON does not change the panel. Each
authored pair supplies 18 documents. The longer forms insert the record
after four or 23 of the same 27 trace lines. Neither model receives
annotations. The target style condition uses the annotations to choose
the highlighted regions on both sides.

## Development finding · A word can encode as zero tokens

The [GLiNER input processor](../../src/core/detect/semantic/gliner/processor.ts)
assigns a word index when it sees the first encoded token. The decoder's
source offsets include **all** words. An isolated escape character
produces no mT5 tokens in X-Small, so predictions after it can land
one word early. With multiple such words the error accumulates.
This is one cause of the [earlier color result](desktop-choice.md#isolating-terminal-color).

### Holding every model input fixed

The [coordinate probe](../../scripts/studies/gliner-coordinates.ts)
used the 384 short plain inputs, 192 positives and 192 controls.
It moved one marker from the end of the document to the beginning.
For each pair it verified identical token IDs, attention masks, word
masks, text lengths, span indices and span masks. It reused one array
of logits and ran the real decoder twice. We also ran a version that
counted only words with encoded tokens when assigning source offsets,
before resolving overlapping predictions. The model grid stayed fixed.
The probe checks the unmodified decoder against the native GLiNER
runtime for each distinct tensor set.

The [results](gliner-coordinates.csv) were identical for ESC, zero-width
space, zero-width joiner and literal lower one eighth block (`▁`).
These are four replications of the same mechanism on the same inputs.
With a trailing marker, three positive documents retained identifying
text. With a leading marker, 186 did. Corrected offsets brought this
back to three, without newly unsafe positives. They also introduced
24 clean alarms and cleared one. On unmodified inputs, three positives
were unsafe and 118 controls changed. Correcting source coordinates
alone still leaves an extra slot in the grid, so agreement with a
run without the marker is not guaranteed. The trailing comparison
differed in 99 selected prediction lists when we excluded that slot.

### Real style commands in the development panel

The [fixed-grid comparison](desktop-grid.csv) runs on the short subset
of the development panel. Each row has 192 positives and 192 controls.
The first-word format marks the two parts of the name separately.

| Style      | Unsafe, raw | Unsafe, corrected | Alarms, raw | Alarms, corrected | Lost marked units |
| ---------- | ----------: | ----------------: | ----------: | ----------------: | ----------------: |
| Plain      |           3 |                 3 |         118 |               118 |                 0 |
| Block      |         187 |                 3 |          96 |               123 |                 0 |
| Value      |         189 |                17 |          59 |                53 |                34 |
| Prefix     |         192 |                12 |          24 |                68 |                 6 |
| First word |         192 |               139 |          48 |                47 |                18 |

Of 1,920 outputs, 1,065 changed. The new mapping recovered 616 whole
marks and introduced no new whole miss. However, three formerly safe
documents exposed the beginning of the same Thai name, and 58 marked
UTF-16 units lost coverage across the panel. There were 105 new alarms
and 41 cleared alarms. We rejected this change for shipping. There is
a real alignment defect even though this repair falls short of the
regression criteria. A corrected adapter still sees style parameters
such as `36m` attached to the following word.

Reproduce with Node 24.18.0, local X-Small weights and a new directory.
The probe checks the weight hashes. These are native accuracy runs.

```sh
dir=.benchmark/coordinate-replay
LESHY_LOAD=unknown LESHY_RUN=coordinate-replay node --import ./scripts/record-timing.ts scripts/studies/gliner-coordinates.ts "$dir"
node scripts/studies/desktop-table.ts fixed-grid "$dir/raw.json" "$dir/aligned.json"
```

## Worker parity and cancellation

At `9934910` both desktop candidates can use a
[shared request handler](../../src/worker/handler.ts). Previously
clearing the input while loading could still start an old scan.
Clearing a cache during inference also allowed the current window to
write into it later. The handler checks generation before starting
inference and again before posting results. It clears the backend again
if the old request finishes after a clear. It does not interrupt an ONNX
call that is already executing.

At `1f36194` we added configuration overrides and progress callbacks to
the [experimental Nym worker](../../e2e/nym.worker.ts). It now yields
between windows, including short secondary readings. The study keeps
the trial 147 floor of 0.15. Per-label cutoffs can raise this minimum.
The worker uses a fixed tag set, so a custom GLiNER label has no learned
Nym equivalent. This experiment does not add a selectable shipping model.

The [Electron probes](../../e2e/desktop-probes.ts) exercise both
workers on the same sequences. They check repeated results, manual
preservation, salt, detector toggles, rules-only operation, custom
rules, manual replacement, supersession, clearing and Nym cache reuse.
A separate disposable app omits Nym assets at first. The same worker
must warn, return a rule-based result, and then load the restored
assets without a warning. Both workers passed. On the synthetic probe,
disabling only person detection caused GLiNER to label the name as
an organization. Nym left it alone. Neither worker used the disabled
person detector. Disabling all three semantic labels left the text
unchanged in both.

## Development experiment · Reading individual lines

We considered a second reading of the whole visible input or up to
eight [individual visible lines](../../scripts/studies/local-reading.ts).
Each line must be at most 384 UTF-16 units with at least two adjacent
words starting with an uppercase, titlecase or uncased letter.
The second reading only adds predictions. We project complete words
separately across style changes and leave the commands in place.
A prediction with a style change inside a word is ineligible. An
existing raw prediction that contains the entire word prevents a
duplicate suggestion. The [supplement](../../scripts/studies/reading.ts)
accepts only person spans containing two to four words.

We tested four support criteria (none, overlap with a raw person
prediction, recognized first name, either) at five score floors
(0.8, 0.95, 0.98, 0.995, 0.999). After inspecting the short development
grid we combined the two most useful Nym criteria. Accept a visible
name at 0.98 or above, or at 0.8 or above with either form of support.
The [short replay](name-readings-short.csv) includes that combination
as `hybrid` and `line-hybrid`. These cutoffs are empirical tuning
choices. Scores are not calibrated probabilities.

On the 1,920 short cases, the Nym line combination lowered unsafe
documents from 335 to 157 of 960 positives with no new clean alarm,
visible damage or lost position. In 62 instances a previous
replacement ceased to exist at the same boundaries. No intact range
changed its type or fake. A larger recognized name can therefore change
the old pseudonym. The whole visible combination improved coverage
slightly more (149 unsafe), but would require reading an entire long
document twice. GLiNER's line combination improved 324 documents
but consumed 54 additional unmarked units.

The [archived screen](name-readings-archive.csv) used fixed native
Nym predictions and the previously checked outputs after the JSON
repair. We verified the prediction and corpus hashes. For this screen
only, keep the baseline record where the supplemental pass adds no
prediction. Otherwise scrub the input again. Use a single ONNX
intra-op thread for the additional lines. The five panels covered
15,849 documents. The combined reading recovered two whole occurrences
on history, 20 on the previous incidents and one on validation. It
changed no output on the printed Node records or development panel.
We observed no new alarm, lost position or new visible damage.
Only 59 documents changed. These are known panels, with a different
distribution of dialogue and technical terms from the stress panel.

## Candidates frozen for the independent test

The study build is `1acd460`. This selection precedes opening the
independent fixtures and the completion of the longer development
runs. We will not use either to choose another cutoff. Compare the
following workers using default settings in fresh Electron processes.

| Worker                          | Input and policy                                                                             |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `gliner`                        | Shipping desktop settings                                                                    |
| `nym-cache`                     | Nym trial 147 with bounded window reuse                                                      |
| `nym-line`                      | Same Nym worker with the combined line reading                                               |
| `gliner-visible`, `nym-visible` | Only the semantic adapter reads the visible text                                             |
| `gliner-blank`                  | Replace ESC with a space for inference only, preserving all other characters and raw offsets |

The last condition removes a tokenless word but leaves the bracket,
color parameters and adjoining letters in the input. It can affect
word windows and span enumeration. It is distinct from the fixed-logit
intervention. Verify the default workers against earlier outputs and
check raw controls for the input interventions. Treat any regression
as a reason to keep the corresponding change experimental.

Use the [transfer report](../../scripts/studies/transfer-report.ts) to
compare individual marked occurrences, source positions and incident
clusters. A word is a maximal run of Unicode letters, marks or numbers.
Count an intact word if no replacement intersects it. Include first and
last words separately only for multiword person names. Count even short
words and organization suffixes, so an intact word alone need not
identify someone. For each incident, sum before and after counts across
the included renderings and report how many incidents improved and
worsened. The remaining incidents are tied. A person with several
mentions can contribute several occurrences but only one distinct
string to the count of wholly exposed values.

### Stability and sensitivity to the mix of formats

Before running the independent workers we added a
[stability analysis](../../scripts/studies/transfer-stability.ts).
Collapse each of the 229 authored mentions across nine renderings and
record whether the scorer found a whole miss every time, some of the
time or never. Count a mention as consistently covered only if it never
has a whole or partial miss. Repeat by exact value and type, taking the
worst result among repeated mentions in each rendering. This leaves 139
person and 65 organization strings. An exposure on all nine versions of
one name is a recurring problem, with only one distinct name as evidence.

For each mention, ask whether its state (covered, partial or whole)
changes with style at any fixed position. Separately count changes with
position at any fixed style. The two counts can overlap. They exclude
changes within a state, so two different surviving fragments count as
the same state. The scorer ignores punctuation and some organization
connectors when deciding whether text identifies someone. The separate
offset comparison includes these characters.

To examine sensitivity to the document mix, give each position the
same weight. Let the fraction of styled inputs vary from zero to one,
splitting it equally between block and target styles. The three styles
contain the same number of marks and positives. For each measure the
weighted difference is therefore a straight line between the plain
difference and the mean of the two styled differences. Also examine
the endpoints using only block or only target styling. These are
hypothetical mixtures. We have no telemetry about actual use.

## Full development results

The [native replay](name-readings.csv) contains 45 settings for each
model across all 5,760 documents. Each row has 2,880 positives and
2,880 controls. Eight of every ten documents use styling, including
one condition where the two words are separate marks. The panel
repeats only 24 names. Compare counts within this panel.

| Native reading                        | Unsafe | Clean alarms | Lost marked units | Newly damaged visible units |
| ------------------------------------- | -----: | -----------: | ----------------: | --------------------------: |
| GLiNER raw                            |  2,283 |        1,819 |                 0 |                           0 |
| GLiNER visible only                   |    600 |        1,832 |               193 |                      15,878 |
| GLiNER raw plus line                  |  1,332 |        1,819 |                 0 |                         119 |
| Nym raw                               |  1,241 |           27 |                 0 |                           0 |
| Nym visible only                      |    636 |           97 |               927 |                         516 |
| Nym raw plus whole visible supplement |    443 |           27 |                 0 |                           0 |
| Nym raw plus line                     |    590 |           27 |                 0 |                           0 |

Both supplements use the combined cutoff. The whole visible supplement
runs only when styling changes the text. Reading the entire document
again recovered more here. The selected line policy recovered 712 whole
misses and resolved 651 unsafe documents. It displaced 189 original
mappings without changing the fake or type on any preserved range.
The same clean alarm count alone would have hidden the extra damage
on mixed GLiNER inputs. Taking all visible Nym predictions in addition
to raw ones also retained every marked position, but introduced 71
alarms and 516 units of visible damage.

The [Electron baselines](shift-workers.csv) used the earlier workers.
GLiNER left 2,284 positives unsafe and changed 1,823 controls. Nym
left 1,241 unsafe and changed 27 controls. Switching recovered 1,034
whole misses and introduced 68. Nym reproduced the native output
digest. GLiNER differed from native on 1,146 outputs. Its net change
of four clean alarms concealed 73 new alarms and 69 cleared ones.
The native and Electron comparisons answer separate questions.

To repeat the development screen, follow the
[local setup](desktop-choice.md#reproducing-the-paired-runs) and use a new directory.
The short split is the first 1,920 rows of the full cache. All batches
contain 64 paired predictions and the loader checks their digests.

```sh
study=shift-replay
dir=".benchmark/$study"
export LESHY_LOAD=unknown
runShift() {
  LESHY_RUN="$study-$1" node --import ./scripts/record-timing.ts "${@:2}"
}
runShift collect scripts/studies/desktop-replay.ts "$dir/raw" shift collect
runShift lines scripts/studies/line-cache.ts shift "$dir/local.json"
for suite in shift-short shift; do
  runShift "$suite" scripts/studies/shift-trials.ts "$dir/raw" "$suite" "$dir/$suite" "$dir/local.json" > "$dir/$suite.csv"
done
```

For the archive screen use the same paired cache format for each of
`history`, `incidents`, `printed`, `develop` and `validation`. Replay
the `nym` policy on each with the repaired engine. Run
[the line screen](../../scripts/studies/line-screen.ts) with a new
destination directory followed by the five alternating pairs of cache
directory and reference JSON file. The reference must have the same
prediction digest. See [the earlier study](desktop-choice.md) for the
source of the archived predictions.
