# A blinded desktop comparison

## Decision · Keep GLiNER X-Small on desktop

The [independent Electron comparison](desktop-transfer.csv) favors
GLiNER on complete values, the first criterion in the protocol.
Nym preserves much more technical text and leaves fewer documents
with identifying fragments or whole misses in this particular mix.
It also leaves more people and organizations entirely exposed in all
nine renderings. Keep Nym experimental. Neither worker can be trusted
to catch every name in debugging text.

### Independent results

The panel contains 96 independently authored pairs. The 864 positive
documents contain 2,061 marks. The 864 controls match their formats.
An unsafe document has at least one identifying character left in a
mark. A clean alarm is any replacement in a control. Mixed damage
counts positives where a replacement touched visible text outside
the marks. Lower counts are better in every column.

| Worker                              | Whole misses | Partial misses | Unsafe positives | Clean alarms | Mixed damage |
| ----------------------------------- | -----------: | -------------: | ---------------: | -----------: | -----------: |
| Shipping GLiNER                     |          596 |            730 |              609 |          406 |          421 |
| Nym trial 147                       |          670 |            242 |              538 |           86 |           79 |
| Nym plus line                       |          651 |            224 |              526 |           86 |           79 |
| GLiNER visible                      |          187 |             75 |              172 |          420 |          238 |
| Nym visible                         |          434 |            192 |              414 |          131 |           94 |
| GLiNER with ESC replaced by a space |          176 |            138 |              204 |          427 |          266 |

Switching from GLiNER to Nym introduced 342 whole misses and
recovered 268. It made 106 positives newly unsafe and resolved 177.
Of the 96 original incidents, 37 improved on whole misses, 48
worsened and 11 tied. Nym cleared 361 clean alarms but introduced 41.
Removing any one scenario family left GLiNER ahead on whole misses
by 39 to 98. These counts describe the synthetic panel. The nine
renderings are repeated measurements.

The [stability analysis](desktop-stability.csv) shows why the count
of distinct exposed values alone can mislead. GLiNER wholly missed
142 different strings at least once and Nym 136. GLiNER missed seven
person names and two organizations in every rendering. Nym missed
12 and nine respectively. Six of those persistent misses were shared.
For repeated values we take the worst mention per rendering. The
counts of persistently missed individual mentions were also nine and 21. Neither model converted a value covered every time by the other
into a whole miss every time.

GLiNER left 416 whole person marks and 180 whole organization marks.
Nym left 435 and 235. Of 1,242 multiword person marks, the first word
survived intact 342 times with GLiNER and 409 with Nym. The last word
survived 777 and 450 times respectively. These are positions, not
labels for given names and surnames. On the plain inputs alone, Nym
left both first and last words intact more often.

### How much did the extra line reading transfer?

Only 33 of 1,728 Nym outputs changed. Adding the supplemental reading
recovered 19 whole misses in six incidents, resolved 12 unsafe positives
and gained 351 marked UTF-16 units. We measured no new whole miss,
newly unsafe document, lost position, new clean alarm or additional
visible damage. All 19 whole recoveries came from the target style.
The number of person strings covered in every rendering rose from
32 to 41. The same 21 strings remained wholly exposed in every
rendering. None of the plain-text whole misses went away.

On the development stress panel the line policy recovered half the
whole misses. Here it recovered 19 of 670, or 2.8%. The stress panel
uses only person names and oversamples two-word names, including
styles that split a name into two marks. It also supplied the tuning
examples. We cannot apportion the drop between differences in the
documents and selection on the development data. The incremental
benefit is real on this panel but falls short of a model switch.

### Does the best model stay the best?

The answer depends on both the input adapter and the metric. Each
row below compares the same underlying incidents across the same three
positions. Raw and visible columns give GLiNER / Nym. Each style has
687 marks and 288 positive documents.

| Style                  | Raw whole | Visible whole | Raw unsafe | Visible unsafe |
| ---------------------- | --------: | ------------: | ---------: | -------------: |
| Plain                  |  42 / 139 |      42 / 139 |   48 / 135 |       48 / 135 |
| Styled block           | 161 / 156 |      42 / 139 |  276 / 148 |       48 / 135 |
| Highlighted values     | 393 / 375 |     103 / 156 |  285 / 255 |       76 / 144 |
| Both styled conditions | 554 / 531 |     145 / 295 |  561 / 403 |      124 / 279 |

The [earlier reversal](desktop-choice.md#checking-the-model-input-intervention-in-electron)
reappeared on the styled subset, on both whole misses and unsafe
documents. The raw whole-miss lead was fragile. Nym improved 40
incidents, worsened 43 and tied 13. Removing the ten database
incidents put GLiNER five whole misses ahead. The visible-input
GLiNER lead survived every single-family omission by 98 to 144
whole misses. On clean alarms Nym retained its advantage with both
input policies. Across all three styles, GLiNER led on whole misses
under both policies.

For raw whole misses, Nym's difference from GLiNER is +97 on plain
inputs, −5 on blocks and −18 on highlighted values. Giving the two
styled conditions equal weight puts the tie at 97 / (97 + 11.5),
or 89.4% styled input. The tie moves to 95.1% for blocks only or
84.3% for highlighted values only. For unsafe documents the equal
mix crosses at 87 / (87 + 79), or 52.4%. A workload between those
two crossovers favors different models on the two measures. These
are consequences of the observed counts under a specified mixture,
not estimates of user traffic.

Placement also matters. Across styles, Nym had 176 whole misses
against GLiNER's 196 for standalone incidents. With the incident
early in the longer log, the counts were 263 against 205. Late in
the same filler they were 231 against 195. Changing placement also
changes token position and surrounding text.

### Why none of the input changes can ship as tested

Reading visible text recovered 438 whole misses for GLiNER but
introduced 29, lost 431 marked units and added 76 alarms. For Nym
it recovered 267 but introduced 31, lost 376 units and added 50
alarms. Replacing just ESC with a space for GLiNER recovered 435
and introduced 15. It lost 468 marked units and added 57 alarms.
All 15 newly whole misses occurred in already unsafe documents.
Six were previously covered and nine were partial misses. In all 15
cases another mark in the document was already unsafe. Zero newly
unsafe documents does not rule out either regression.

The [paired style transitions](desktop-style.csv) compare the
same visible source positions against plain text. With visible
model input, styling the block changed no mention's state for
either model. Highlighting values changed 63 covered marks to
whole misses for GLiNER and 17 for Nym. Another one and three
respectively went from partial to whole. This residual occurs
even when the semantic input is identical.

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

## Supplemental screen · Technical controls

After seeing the independent line results, we ran the same frozen
policy on six existing development suites using single-threaded native
Nym. This is a [sparse regression screen](name-readings-controls.csv).
It counts opportunities to change an output. It does not estimate
either pipeline's overall accuracy on the suites.

Of 82,942 documents, 33,472 contained an eligible line. In 3,800 a
line supplied at least one well-formed person prediction at 0.8 or
above, ignoring support and duplication. Full-document inference
on those inputs left only 106 with an additional prediction after
support and duplicate checks. Of these, three came from service pairs,
78 from the repeated-word suite and 25 from the precision suite.
All had marked values. Only four results changed, all in the last
suite. One whole miss was fully covered. No marked position was
lost and no additional unmarked text changed. Five previous ranges
disappeared. No intact range changed its type or fake.

The [screen](../../scripts/studies/line-controls.ts) skips full
inference when a line cannot supply an additional prediction, even
with every support check relaxed. It evaluates both full outputs
only when extra predictions remain. This is valid for this additive
policy. The lack of any changed clean result follows from zero clean
inputs receiving an additional prediction. It gives little evidence
about the outcome when a clean input does receive one.

```sh
LESHY_LOAD=unknown LESHY_RUN=line-controls node --import ./scripts/record-timing.ts scripts/studies/line-controls.ts .benchmark/line-controls
```

## Worker controls and replication

Both updated workers reproduced the earlier post-repair results on
all 2,304 incidents. On the independent panel, the GLiNER study
worker in raw mode reproduced the shipping worker exactly. Cached
Nym reused 680 of 4,344 windows and matched the uncached run. Each
[control](desktop-workers.csv) matched on output digests and every
scored record. No inference failure, unexpected fallback or integrity
violation occurred. All plain records in the visible and blank runs
matched their original baselines. Accuracy runs shared the machine
with other work. Do not compare their timings.

Use the [earlier build procedure](desktop-choice.md#reproducing-the-paired-runs)
with a fresh study directory. The disposable shell and supplementary
worker were built at `1acd460`. The independent data and analysis
are in the subsequent commits on this branch. Use the runner with
the committed panel, local model files and Node 24.18.0. The worker
experiments used Electron 44.12.2 on macOS arm64 with six WASM threads.
Use Bash for the following commands. Nothing is installed in the
shipping application.

```sh
set -eu
unset ELECTRON_RUN_AS_NODE
export LESHY_LOAD=unknown
for job in nym-cache:incidents gliner:incidents gliner:independent nym-cache:independent nym-line:independent gliner-visible:independent nym-visible:independent gliner-blank:independent gliner-control:independent nym:independent; do
  model=${job%:*}
  suite=${job#*:}
  runDesktopStudy "$model-$suite" e2e/desktop-choice.ts "$study" "$model" "$suite" "$dir/$model-$suite.json"
done
files=()
for model in gliner nym-cache nym-line gliner-visible nym-visible gliner-blank; do
  files+=("$dir/$model-independent.json")
done
node scripts/studies/transfer-style.ts "${files[@]}"
pairs=()
for model in gliner nym-cache gliner nym-line nym-cache nym-line gliner-visible nym-visible gliner gliner-blank gliner gliner-visible nym-cache nym-visible; do
  pairs+=("$dir/$model-independent.json")
done
node scripts/studies/transfer-report.ts "${pairs[@]}"
node scripts/studies/transfer-stability.ts "${pairs[@]}"
```

For the worker table use [the paired table script](../../scripts/studies/desktop-table.ts)
with label, before and after triples. Compare the earlier repaired
incident runs to the first two runs above. For the independent controls
compare `gliner` to `gliner-control` and `nym` to `nym-cache`.

## Repeated edits in Electron

The [six passes](desktop-line-latency.csv) repeat the
[earlier long edits](desktop-choice.md) on an Apple M1 Pro. Each
fresh process used an isolated profile, local WASM with six threads,
a warmup probe, then 96 sequences of six requests. Clear the cache
before each original. Time the worker round trip without UI debounce.
The table reports the 480 subsequent edits in each pass. The CSV
also includes warmup, all requests, peak renderer working set and
individual edit types.

| Worker        | Median ms, forward / reverse |        p95 ms |        p99 ms |
| ------------- | ---------------------------: | ------------: | ------------: |
| GLiNER        |                1,071 / 1,070 | 1,101 / 1,088 | 1,135 / 1,104 |
| Cached Nym    |                    345 / 345 |     451 / 447 |     467 / 471 |
| Nym plus line |                    347 / 346 |     450 / 447 |     463 / 455 |

Every reverse pass reproduced the output digest. Every undo restored
the original output. Both baseline workers reproduced the previous
edit study. GLiNER left 26 unsafe requests with no whole miss.
Nym's line reading changed 54 outputs and reduced unsafe requests
from 95 to 44. There were no losses or new visible damage, but
all 36 whole misses remained. They were the same synthetic name,
`Tõnu Mägi`, repeated across six positions and six revisions.

The extra reading added 576 window requests per pass. Of these,
480 hit the cache. The test edits the log prefix while keeping
the name line unchanged. Similar median times for these two Nym
policies therefore tell us little about editing the line itself.

We scheduled no other benchmark jobs during the six passes. Across
passes, CPU idle fractions in the preceding 15 seconds ranged from
88.2% to 94.1%. Power was AC and thermal state nominal at both ends.
Other host work and energy mode were unknown. The ordering repeated
on this machine. Retain the timing classification of `unknown`
pending quiet replication on a second machine. Renderer peak memory
is process memory, not model size.

```sh
export LESHY_SAMPLE_BASELINE=1
edits=()
for step in a-gliner a-nym-cache a-nym-line b-nym-line b-nym-cache b-gliner; do
  file="$dir/$step-edits.json"
  runDesktopStudy "$step-edits" e2e/desktop-choice.ts "$study" "${step#*-}" edits "$file"
  edits+=("$file")
done
node scripts/studies/desktop-latency.ts "${edits[@]}"
node scripts/studies/desktop-report.ts "$dir"/a-{nym-cache,nym-line}-edits.json
unset LESHY_SAMPLE_BASELINE
```

## Diagnostic follow-up · Where did evidence disappear?

After inspecting the raw and visible results, we planned a descriptive
replay. Keep the six settings unchanged. Capture only prediction
coordinates, detector, type and score from the two raw adapters in a
separate experimental build. Run the existing policies on these
predictions, then reproduce both the raw results and the visible-input
results. For the latter, use the predictions of the corresponding plain
document and project them onto the original source. Require every
final output digest and scored record to match the frozen Electron
pass. Report any mismatch before interpreting the replay.

At each stage count a source occurrence as wholly missed if none of
its letters or digits is covered. A partial miss leaves at least one
letter or digit untouched. Compare these counts against the main
scorer, which also handles output collisions and organization
connectors. Count clean alarms from any range. The union of proposed
ranges measures available evidence before resolution. It does not
simulate an export. Include all detector types because a mislabeled
span can still cover a value.

GLiNER's adapter already applies its detector thresholds. Nym's adapter
includes word alignment, joining, surname completion and technical
filters. Its separate trial 147 policy can then suppress or add spans.
The adapters are application components, so their outputs cannot
establish an intrinsic ranking of the model weights.

For a new whole miss with visible model input, compare plain and
styled coverage with the same predictions. Count how often a
prediction over the value crosses a style command, then test the
previous bracket observation with the same prediction in an isolated
semantic filter. This is a mechanism check. It cannot establish that
changing a filter in the full pipeline would be safe. We will not use
these observations to tune another candidate on this panel.

## The engine reversed the order on the same proposed spans

The [adapter trace](desktop-trace.csv) reproduced every final output
and scored record in all four Electron passes. The source-only
measurement counts all letters and digits, including the connector
`i` in the synthetic organization `Kropla i Głaz`. That value
accounted for all differences from the main scorer, which ignores
this connector. Six GLiNER raw marks and nine GLiNER visible marks
differed in state. None differed for Nym.

The following counts use the same source-only definition from start
to finish. The adapter column counts marks that none of the proposed
ranges touched on a letter or digit. The next two columns count marks
that lost their last covered letter or digit, or gained their first,
during subsequent processing. The last column counts whole misses
after resolution and replacement. The separate trial 147 policy
changed no whole-miss state on these passes.

| Raw input     | Adapter misses | Lost last coverage | Gained first coverage | Final misses |
| ------------- | -------------: | -----------------: | --------------------: | -----------: |
| GLiNER plain  |             35 |                 11 |                     4 |           42 |
| Nym plain     |            144 |                  6 |                    11 |          139 |
| GLiNER styled |            455 |                124 |                    28 |          551 |
| Nym styled    |            563 |                  5 |                    37 |          531 |

On styled inputs GLiNER started with 108 fewer whole misses and
finished with 20 more. The primary scorer puts that final difference
at 23. The reversal occurred without changing the predictions. On
plain inputs the ordering held. On all inputs together, GLiNER
proposed at least one span on 778 clean documents and changed 406.
Nym's corresponding counts were 86 and 86. A proposed range alone
says nothing about whether a resulting pseudonym would preserve syntax.

On the complete raw panel, 659 of Nym's 670 whole misses had no
adapter evidence touching a marked letter or digit. Only 11 lost
the last such coverage downstream. Nym would need another source
of evidence for most of these misses. The adapter has already decoded
the winning label and applied several filters, so these numbers say
nothing about whether other labels had useful scores.

### A control for the style bracket

With visible model input, highlighting individual values introduced
64 GLiNER and 20 Nym whole misses compared with the same plain
records. In 63 and 17 cases respectively a projected prediction
overlapped the mark and contained a style command. In every one
of those cases, at least one such prediction failed to cover a letter
or digit in the isolated semantic filter and did cover one after we
substituted a space for the opening bracket in its escape sequence.
The score and offsets stayed fixed. The control deliberately breaks
the style command. It omits competing spans, key values and structural
syntax. It therefore demonstrates a reproducible rejection mechanism,
without estimating the impact of a production repair.

For comparison, only 10 of the 480 new raw GLiNER whole misses
relative to plain text showed this bracket effect. No raw Nym miss
did. Which stage warrants attention depends on which text the
adapter reads.

### Repeating the trace

Use a second disposable build with the study worker and runner at
`8f6254f`. Only the fixed synthetic panel supports trace capture. The
worker returns spans without text. In the Nym run it records them
before applying trial 147. Keep the original result files in `$dir`
and point `$probe` at the second study directory name.

```sh
for model in gliner nym; do
  runDesktopStudy "$model-trace" e2e/desktop-choice.ts "$probe" "$model-trace" independent ".benchmark/$probe/$model-trace.json"
done
node scripts/studies/transfer-trace.ts \
  ".benchmark/$probe/gliner-trace.json" "$dir"/{gliner,gliner-visible}-independent.json \
  ".benchmark/$probe/nym-trace.json" "$dir"/{nym-cache,nym-visible}-independent.json
```

## Editing several candidate lines

The [second timing test](desktop-batch-latency.csv) used shorter
logs with nine lines after a header. The last line has a highlighted
name or technical value. Changing the case of one earlier label makes
the last line the eighth or ninth eligible line at the same offset.
We used the 24 development names and 24 controls in both positions.
Each of the 96 sequences has an original, a header change, a change to
one eligible line, a batch change to all eligible lines and an undo.
Only the first eight eligible lines get a supplemental reading.

| Revision    | Cached Nym median ms | Plus line median ms | Extra cache hits per request |
| ----------- | -------------------: | ------------------: | ---------------------------: |
| Header only |              50 / 50 |             68 / 69 |                            8 |
| One line    |              50 / 50 |             76 / 76 |                            7 |
| Batch       |              50 / 50 |           132 / 132 |                            0 |

All comparisons use 96 requests per revision per pass. The cost
remained measurable even with eight cache hits. Window reuse still
requires tokenizing and decoding each line and yielding between
windows. We did not isolate those costs. All outputs repeated and
all undos matched. CPU idle fractions before launch ranged from
81.1% to 91.9%. AC power and nominal thermal readings held at both
endpoints. As in the longer test, other host work remains unknown.
The second line pass exited about 72 seconds after the last measured
response. The recorder retained this interval. These figures measure
worker requests only, excluding process teardown.

The [coverage comparison](desktop-batch-edits.csv) changed exactly
five of 480 outputs, the five revisions of one name in eighth
position. All five went from partial to covered. No other document
changed. The ninth line did not benefit. The full-document model
also sees the capitalization change. Compare policies within each
condition, not as though the prompts were identical across positions.

```sh
export LESHY_SAMPLE_BASELINE=1
batch=()
for step in a-nym-cache a-nym-line b-nym-line b-nym-cache; do
  file="$dir/$step-line-edits.json"
  runDesktopStudy "$step-line-edits" e2e/desktop-choice.ts "$study" "${step#*-}" line-edits "$file"
  batch+=("$file")
done
node scripts/studies/line-latency.ts timing "${batch[@]}"
node scripts/studies/line-latency.ts quality "${batch[0]}" "${batch[1]}"
unset LESHY_SAMPLE_BASELINE
```

## Exploratory review without another inference pass

After the trace we tested whether Nym's unused scores could help
locate exposed names. The [native probe](../../scripts/studies/nym-review.ts)
reproduced every raw Nym Electron record on the independent panel.
It reused the original classifier logits, checking that the analysis
requested no new window. This still requires additional computation.

For each aligned token, sum the softmax mass of both BIO tags for
given names, surnames and company names. Exclude tokens without
letters and tokens touching a style command or replacement. Choose
the highest remaining score in the document, breaking ties in source
order. Rank documents by that score. Consult annotations only after
choosing the location. A hit means that the suggested token overlaps
a letter in a wholly missed mark. Separately count hits on partial
misses. This can include a single word fragment. We did not test a
review UI or whether a human would recognize the identity.

The [results](desktop-review.csv) distinguish two tasks. Of 1,728
documents, 422 contained a whole miss. The top 172 by score included
83 such documents, against an expectation of 42 for random document
selection. The proposed location actually hit a whole miss in 44,
spanning 25 of the original incidents. Choosing a uniformly random
eligible token within those same 172 documents would yield 8.17 hits
in expectation. Another 103 suggestions hit a partial miss only.
Twenty-one flagged documents were clean. At this budget the location
found only 44 of 422 documents with a whole miss. Suggesting one
location in every document raised that count to 315, at the cost of
flagging all 864 clean controls too.

The top tenth of the panel sets a score cutoff of
`0.36288116449407076`. Carry that value unchanged to the previous
incident, variable and printed Node panels to test flag volume. Use
the same active model and preserve class balance within each panel.
The synthetic cases were previously opened, and neither this score
nor the chosen budget is calibrated for real documents.

## Supplemental reading in the built desktop worker

The [Electron regression runs](desktop-line-workers.csv) reproduced
the native output digests on the 5,760 shift documents, the earlier
2,304 historical documents, the 2,304 original incidents and the
2,240 records printed by Node. This includes the 651 newly covered
positive shift documents. On 384 variable logs the extra reading
recovered 21 of 56 whole misses and resolved 36 of 78 unsafe
documents. Both workers changed two controls. No extra alarm, lost
marked position or new damage occurred in these paired line tests.

The worker still misses too many whole names to replace GLiNER.
The long edits illustrate the trade-off directly. The line candidate
resolved 26 unsafe requests relative to GLiNER but introduced 36
whole misses and lost 458 marked units.

Use the same frozen build as the [primary comparison](#worker-controls-and-replication).
The current runner supports the additional edit schedule. For a
self-contained comparison, rerun both workers on each panel. Our
references on the historical and printed panels came from the
earlier, uncached worker and matched the archived baseline digests.
The shift reference also used the earlier uncached worker.

```sh
for suite in history incidents printed variable shift; do
  for model in nym-cache nym-line; do
    file="$dir/extra-$model-$suite.json"
    runDesktopStudy "extra-$model-$suite" e2e/desktop-choice.ts "$study" "$model" "$suite" "$file"
  done
  node scripts/studies/desktop-report.ts "$dir"/extra-{nym-cache,nym-line}-$suite.json
done
```

## The best location can have a very low score

At `e742e2b` we fixed the review cutoff above. The
[follow-up](desktop-review-fixed.csv) uses the same cutoff on each
older panel, including the long edits added after the variable results.
We reproduced every Nym reference record. A flag suggests one token.
"Located" means the token overlaps a letter of a whole miss. "Partial"
counts overlaps with a partial miss only. The remaining flags did
neither. The random column is the expected number of whole hits when
choosing a random eligible token in each flagged document.

| Panel                   | Documents | With whole miss | Flagged | Located | Partial | Random |
| ----------------------- | --------: | --------------: | ------: | ------: | ------: | -----: |
| Independent             |     1,728 |             422 |     172 |      44 |     103 |   8.17 |
| Earlier incidents       |     2,304 |             132 |     121 |      10 |      53 |   7.77 |
| Variable logs           |       384 |              56 |       7 |       1 |       6 |   0.02 |
| Records printed by Node |     2,240 |               0 |     128 |       0 |       0 |      0 |
| Long edit sequences     |       576 |              36 |      31 |       0 |      31 |      0 |

All 128 flags on the printed panel occurred on records without
identifying text left in the annotations, including 24 clean controls.
The variable logs and edits show a different problem. Without a cutoff,
the highest-ranked eligible token located a whole miss in all 56 and
36 documents with one. Both panels repeat a small set of names.
All 36 edit misses were `Tõnu Mägi`. The top score for those cases
ranged from 0.00128 to 0.00548. Even the highest was far below the
cutoff of about 0.363.

A [retrospective calculation](desktop-review-cutoffs.csv) lowered the
cutoff to the minimum needed to flag the first of those edit misses,
then to the highest cutoff that included them all. The first step
increased suggestions on the printed records from 128 to 776. The
second increased them to 951. These are deliberately selected examples
of the cost of retuning on one name. Neither value is a proposed
threshold. Ranking locations within a document and ranking the
documents themselves require separate evaluation.

### Comparing the location with a nearby word

After seeing the fixed-cutoff results we added an
[untrained comparison](desktop-review-neighbors.csv). Keep the
same flagged documents. Blank the replaced ranges and styling,
preserving offsets, then find words made of letters and combining
marks. Prefer words separated from a replacement by only spaces or
tabs, including a remaining fragment with no gap. Within each group
prefer an uppercase, titlecase or uncased initial and then source
order. This method has access to the redaction ranges. It selects a
word, while the score selects a token. Neither has access to the
marked locations during selection.

On the independent panel this rule located 97 partial misses against
103 for the scores, including 87 documents where both located a
partial miss. For whole misses the counts were three against 44.
Both methods located all 31 flagged fragments on the long edits.
On the earlier incidents the word method located one whole miss
and 47 partials, compared with ten and 53. These comparisons concern
the location given the model's choice of document. They do not test
whether a word rule could rank the documents on its own.

Do not turn this threshold into a product warning. Measure time
spent reviewing suggestions, missed identities found and unnecessary
flags on a fresh mix of already-safe and unsafe documents. A cheap
comparison using existing replacement boundaries belongs in that test.

### Reproducing the review study

Use the paired Nym reference files from the same engine, without
the additional line pass. The original printed reference was the
uncached Nym worker. The variable and long edit references used the
cache. Keep the revision order. The script runs Nym natively on one
thread. `different` counts scored records differing from the Electron
reference. Cluster keys for older incidents are layout and subject,
for the variable and printed suites the subject index, and for edits
the central name index. The observation files are for synthetic
benchmark cases only.

```sh
observations=()
references=()
for suite in independent incidents variable printed edits; do
  ref="$dir/nym-cache-$suite.json"
  case "$suite" in
    printed) ref="$dir/extra-nym-cache-printed.json" ;;
    variable) ref="$dir/extra-nym-cache-variable.json" ;;
    edits) ref="$dir/a-nym-cache-edits.json" ;;
  esac
  output="$dir/points-$suite.json"
  runDesktopStudy "review-$suite" scripts/studies/nym-review.ts "$ref" "$output"
  references+=("$ref" "$output")
  observations+=("$output")
done
node scripts/studies/review-neighbors.ts "${references[@]}"
node scripts/studies/review-cutoffs.ts "${observations[@]}"
```

## Unchanged boundaries can still produce different pseudonyms

We replayed both workers' changed results with native Nym, requiring
the exact same result digest and scored record at each step. The
[mapping audit](desktop-line-mappings.csv) includes eight panels.
The counts describe the scope of the audit. Panels overlap in design
and are not independent samples. Of 15,776 comparisons, 837 changed
results. These contained 544 previous replacement ranges. The line
reading expanded 359 and retained 185 at the original offsets.
It left no previously replaced character uncovered.

Two of the 185 retained ranges changed pseudonym. Both came from
the independently authored `authorization/button/alone/positive/target`
case. One mention of `Lívia Sá Barreto` influenced an earlier mention.
The first two words kept the same input offsets and detector type.
The owner of the linked parts changed from `mLívia Sá` to
`mLívia Sá Barreto`. The middle word had previously been treated as
the last word. The leading `m` came from the end of the style command.
Terminal projection corrected the visible span but the linked parts
still referred to the raw text. In both runs the two mentions received
inconsistent pseudonyms. The extra reading exposed this problem in
the audit. The original worker already had it.

To reproduce, pass alternating baseline and line result files to
[the mapping script](../../scripts/studies/line-mappings.ts). It
compares source offsets, type and generated text, and prints owner
changes on retained ranges to standard error. The remaining panels
use the same input pairs as the worker tables.

```sh
runDesktopStudy mappings scripts/studies/line-mappings.ts "$dir"/{nym-cache,nym-line}-independent.json
node scripts/studies/style-identity.ts
```

### Holding the second prediction fixed

The [controlled probe](../../scripts/studies/style-identity.ts)
repeats a name twice and supplies one semantic prediction for the
second occurrence. It uses 16 accented names from development and
the same names with an inserted middle word, two synthetic salts,
and an English generator. Compare plain input, both occurrences
styled with an exact prediction, and the same styled input with the
prediction starting one character early on the final `m` of the
opening command. No model is run.

All 192 documents preserved style commands and covered both mentions.
The [linkage results](desktop-style-identity.csv) differ.

- On plain input both pseudonyms matched in all 64 cases.
- With styling and an exact prediction, two of 32 two-word pairs
  differed. All 32 three-word pairs differed, 31 only in the middle.
  In all three cases where an outer word differed, the initial
  full-name draw included an apostrophe. The whole-name generator
  retried. The linked components made separate generation decisions.
- With the extra `m`, all 64 owners differed from the visible name
  and all 64 pairs disagreed on at least one outer word.

The [generation context](../../src/core/generate/context.ts) derives
the shared person seed from name tokens. The middle-name sub-seed in
[the generator](../../src/core/generate/generators.ts) depends on the
particular original span, so one component and a whole name can yield
different middle words even with the same owner. The three-word
probe uses the same middle word in every example. These counts test
a mechanism, not its prevalence. Do not silently change derivation.
A repair needs an [ADR-0002](../adr/0002-consistency-derivation.md)
mapping review, tests for previously consistent names and a fresh
evaluation outside this panel.
