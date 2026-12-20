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
