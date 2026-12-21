# Does the Best Model Stay the Best After Engineering the Pipeline?

_A paired study of GLiNER X-Small and Nym Small in Leshy Desktop_

_Unpublished draft · December 21, 2026_

## Abstract

When one detector misses fewer names than another, does its advantage
survive the rest of the redaction pipeline? We recorded the ranges
proposed by two local detectors on synthetic debugging text and followed
the same mentions through Leshy's rules, conflict resolution and
replacement generation. On an exploratory panel of styled logs, GLiNER
X-Small started with 69 fewer whole misses than Nym Small and finished
with two more. Before opening a second panel, we predicted that the
gap would again move toward Nym. GLiNER's lead fell from 66 to 10
of 447 rendered mentions. **The narrowing of the gap replicated. The
change of winner did not.** Most of the narrowing came from GLiNER
losing the fragments it had detected in partially covered names.

The desktop decision also depends on which failure matters most. Nym
left fewer documents with any part of a name exposed and preserved far
more technical text. GLiNER left fewer names entirely exposed, especially
in plain text. We kept GLiNER as the desktop default. These results
describe two synthetic panels and two specific integrations. They
cannot tell us how often users encounter either failure.

## From detection to replacement

Leshy replaces sensitive values in debugging text with plausible
substitutes on the user's machine. Suppose someone wants to share
this [synthetic bug report](../../../scripts/studies/independent-dec20.json)
with a colleague.

```text
> Lina O'Rell: On a fresh tab I get two chimes.
I hear the second one only if Benji Cairn is also in the call.
Can we mute Benji Cairn from the mixer and try again?
```

In the recorded test, a terminal color command preceded the first
character and a reset followed the last. The table shows the original
text inside each range, including any surrounding words that the
detector picked up. An empty set means that no final replacement
touched the name.

| Mention          | GLiNER proposal | GLiNER final | Nym proposal and final |
| ---------------- | --------------- | ------------ | ---------------------- |
| Speaker          | `> Lina O'`     | ∅            | `Lina O'Rell`          |
| First reference  | `if Benji`      | `if Benji`   | `Benji Cairn`          |
| Second reference | `mute Benji`    | `mute Benji` | `Benji Cairn`          |

GLiNER proposed a range for every mention. The exported text still
contained the speaker's full name and both copies of the other person's
surname. Two ordinary words, `if` and `mute`, went into replacements.
The latter matters in a bug report about how to reproduce an audio
problem. Nym covered all three occurrences exactly here.

This example, `chat/hush/alone/positive/block`, illustrates three
questions we can ask of any candidate. Did it find any part of the
name? Did the application replace all of it? What else did the
application change in the process?

### Why compare these two?

Our [eleven-model benchmark](../../evaluation/v1/README.md) screened
local models. On its 600-document test set the GLiNER pipeline missed
one annotated value completely and changed 96 of 180 clean documents.
Nym Small missed ten and changed 20. This made Nym a plausible way to
preserve more useful text if we could close the coverage gap. That
[screen](../../evaluation/v1/scores.csv) included addresses, used an
earlier engine and counted all source characters. We use it only to
explain the choice of candidates.

We subsequently changed the engine, experimented with token alignment
and long inputs, and tuned model-specific rules. In a
[replay of 2,304 previously seen documents](../desktop-choice.md#what-changed-when-the-pipeline-changed),
updating the shared engine reduced GLiNER's whole misses from 58 to 53
and Nym's from 103 to 92. Further tuning Nym's policy removed 35 whole
misses on development data and **zero** on those 2,304 documents. A
comparison of benchmark editions would confound changes to the software,
inputs and scoring. We needed a comparison within each document.

## Study design

### Follow the same source positions

We ran the two candidates in Electron using local, quantized ONNX models.
Each worker received the same text, including terminal control characters.
We recorded three lists of source ranges per worker.

1. **Adapter.** [GLiNER X-Small](https://huggingface.co/knowledgator/gliner-x-small)
   scores text spans against requested entity types, following
   [Zaratiana et al. (2024)](https://aclanthology.org/2024.naacl-long.300/).
   We used the [desktop thresholds](../../adr/0001-pii-detection.md#thresholds).
   [Nym Small](https://huggingface.co/Wismut/nym-pii-multilingual-small)
   assigns labels to tokens. Its adapter maps tokens back to the source,
   joins components, completes some surnames and filters technical text.
2. **Model policy.** GLiNER passes through at this boundary. Nym's
   [experimental policy](../../../scripts/race/tracks/nym.ts), frozen at
   trial 147, can add or suppress proposals using the surrounding text.
3. **Final replacements.** The [shared engine](../../../src/core/engine.ts)
   combines proposals with rule detections, resolves conflicts and finds
   repeated references. We scored the input ranges it actually replaced.
   Output offsets would drift whenever a substitute had a different length.

We held each worker's own proposals fixed when tracing what happened
downstream. The two workers could propose entirely different spans.
The first measurement already includes engineering decisions. It cannot
isolate the quality of the weights, and an adapter alone cannot produce
a usable export.

For each annotated occurrence of a person or organization, we counted
the Unicode letters and numbers covered by the union of ranges. We
included organization connectors and accepted a range of any predicted
type. A mislabeled range can still conceal a name. We used the
[same score](../../../scripts/studies/paired-stages.ts) at every stage.

| State        | Letters and numbers covered | Example for `Benji Cairn`                   |
| ------------ | --------------------------- | ------------------------------------------- |
| Covered      | All                         | Both words replaced, together or separately |
| Partial miss | Some                        | `Benji` replaced, `Cairn` copied            |
| Whole miss   | None                        | Both words copied                           |

A whole miss need not preserve punctuation. For final whole misses we
verified that each original letter and number appeared in the copied
part of the export. Conversely, a covered occurrence earns full credit
even if the replacement swallows the entire line. We measured damage
to other text separately.

### Two panels, one prediction

Each panel contained 96 synthetic incidents. Each incident had a
positive version with names and a matched control with technical
values that should survive. A separate agent in the same model
family wrote the [first panel](../desktop-transfer.md#transfer) in a
fresh context under instructions to avoid the detector code, earlier
examples and results. We froze the workers before opening the panel.
We developed the stage comparison after seeing the initial results,
so we treat that comparison as exploratory.

For the replication, a separate GPT Pro run produced twelve families of
eight pairs. The project maintainer withheld the file. We had the
[manifest](../blind-manifest.txt), including the counts and file hash,
when we committed the [protocol](../sealed-protocol.md) at `6c56351`.
The family labels were opaque. We knew how many pairs each contained
and did not know their subject matter.
After release we verified the hash, annotations, distinct inputs and
rendering, then inspected the first pair in each group before inference.
We retained every pair without changing the workers or scoring.

The [renderer](../../../scripts/studies/transfer-panel.ts) combined
three placements with three presentations for both sides of each pair.
An incident appeared alone, after line 4 of a 27-line synthetic trace,
or after line 23. It appeared as plain text, with terminal styling
around the entire incident, or with styling around each annotated value.
The last condition uses the answer key to place the color commands,
including on technical controls. We kept it as a diagnostic.

**The primary comparison used whole-block styling at all three
placements.** This reproduced the condition of interest without
highlighting name boundaries. The exploratory panel had 229 authored
mentions, giving 687 in that comparison. The replication had 80 person
and 69 organization mentions, giving 447. Each panel produced 864
positives and 864 controls across all nine renderings. A repeated name,
a new placement and a new incident are different units of evidence.

We defined the gap as Nym's whole-miss rate minus GLiNER's, in
percentage points. Positive values favor GLiNER. We predicted that
the final gap would be smaller than the adapter gap. Zero change or
an increase would fail that prediction. A reversal required the gap
to start above zero and finish below it.

## Results

### The gap narrowed twice

On the first panel, GLiNER's initial lead was 10.04 percentage
points. The pipeline moved the gap 10.33 points toward Nym, just
enough to put Nym ahead. On the second panel the shift was larger,
at 12.53 points, but GLiNER started 14.77 points ahead.

| Whole-block styling                       | Mentions | Adapter misses, GLiNER / Nym | Final misses, GLiNER / Nym | Change in gap |
| ----------------------------------------- | -------: | ---------------------------: | -------------------------: | ------------: |
| [Exploration](../replication-history.csv) |      687 |                     96 / 165 |                  158 / 156 |     −10.33 pp |
| [Replication](../sealed-stages.csv)       |      447 |                      27 / 93 |                    64 / 74 |     −12.53 pp |

![Whole-miss gaps from adapter to final replacement. Exploration moved from +10.04 to −0.29 percentage points and replication from +14.77 to +2.24. Within replication, only the standalone group crossed zero.](model-ranking.svg)

_Figure 1. Each line connects two measurements on the same mentions.
The three placement rows divide the replication into groups of 149.
They reuse the same 149 authored mentions. Values are rounded after
computing each difference._

The standalone incidents would have reproduced the reversal on their
own. GLiNER went from 10 whole misses to 22, Nym from 22 to 16. In the
longer logs, GLiNER retained a lead of 13 mentions at the early
placement and three at the late placement. Embedding the incident
changes the surrounding text and the input length as well as position.

### GLiNER lost fragments while covering more names in full

We followed each mention from the adapter to the final replacement.
Losing the last covered letter or number creates a whole miss. Gaining
the first removes one, even if the remaining text still identifies
someone.

| Replication, whole block | Adapter misses | After policy | Lost last coverage | Gained first coverage | Final misses |
| ------------------------ | -------------: | -----------: | -----------------: | --------------------: | -----------: |
| GLiNER                   |             27 |           27 |                 43 |                     6 |           64 |
| Nym                      |             93 |           93 |                  0 |                    19 |           74 |

GLiNER incurred 37 additional whole misses on balance. Nym recovered
at least part of 19 mentions. GLiNER's net losses account for 37 of
the 56 mentions by which its lead shrank. The [paired changes](../sealed-flows.csv)
alone tell us little about the severity of those losses.

We therefore [recounted the three states](../observations.md#whole-misses-and-full-coverage-can-increase-together)
after the study. Of the 43 GLiNER losses, 42 were partial misses at the
adapter and one was fully covered. Meanwhile, nine partial misses and
six whole misses became fully covered. GLiNER **increased both its
whole misses and its fully covered mentions**, the latter from 16 to 30. Nym went from 321 fully covered mentions to 339. The two adapters
were much closer on finding a fragment than on finding an entire name.

Proposal coverage is also easy to inflate. An adapter that marks
every line would have zero whole misses. On the [exploratory panel](../desktop-trace.csv),
GLiNER proposed at least one range on 778 of 864 clean controls, of
which the final pipeline changed 406. The corresponding counts for
Nym were 86 and 86. These workers started with very different
tolerances for marking technical text.

### How much depended on the choice of incidents?

Of the 96 replication incidents, 14 shifted the gap toward Nym, one
toward GLiNER and 81 left it unchanged. An unchanged gap can hide
changes in both systems. Giving each incident equal weight left
GLiNER 1.85 percentage points ahead at the end. Giving each family
equal weight left it 1.12 points ahead. On the first panel, either
weighting erased Nym's two-mention win and put GLiNER slightly ahead.

We also repeated the calculation twelve times, omitting one replication
family at a time. The gap moved toward Nym in every case. Only one
omission changed the winner. The eight incidents labeled `nrc`
contributed a GLiNER lead of 13 mentions at the adapter and the same
13 at the end. Removing them turned the final lead of ten into a
deficit of three. **The family that decided the winner contributed
nothing to the change in the gap.** The [full omission table](../sealed-results.md#how-stable-was-the-ranking)
retains all twelve comparisons.

## Which mistakes would a switch introduce?

Whole misses give no extra credit for moving from partial to full
coverage. To see the cost of that choice, read across each row of
the following table. It compares the final outputs of the two systems
on the same 447 mentions, using the source score throughout.

| GLiNER final state | Nym covered | Nym partial | Nym whole |   Total |
| ------------------ | ----------: | ----------: | --------: | ------: |
| Covered            |          26 |           1 |         3 |      30 |
| Partial miss       |         269 |          29 |        55 |     353 |
| Whole miss         |          44 |           4 |        16 |      64 |
| **Total**          |     **339** |      **34** |    **74** | **447** |

Nym completely covered 44 mentions that GLiNER missed entirely.
GLiNER did the reverse only three times. How could Nym still have
more whole misses? The difference came from partial coverage. On 55
mentions GLiNER caught a fragment and Nym caught nothing. Only four
went the other way. Those 51 additional losses outweighed the
41-mention advantage between the two extremes.

The 269 partial misses that Nym covered completely are equally
important. On these blocks, a reader concerned with **any surviving
part of a name** would have a strong reason to prefer Nym.

### Whole names, fragments and damaged technical text

For the product decision we used the existing [desktop scorer](../../../scripts/climb/score.ts).
It discounts the standalone organization connectors `and`, `und` and
`i`, and checks whether a replaced value occurs again in the output.
This distinction matters. On the first panel a single repeated
organization, `Kropla i Głaz`, changed the GLiNER block count from
158 whole misses under the source definition to 161 under the desktop
definition. We never subtract a desktop score from an adapter score.

The [replication totals](../sealed-desktop.csv) below give all nine
renderings equal weight. The last two columns count individual outcomes
that appeared or disappeared when switching from GLiNER to Nym.

| Desktop outcome                            | GLiNER | Nym | New with Nym | Cleared with Nym |
| ------------------------------------------ | -----: | --: | -----------: | ---------------: |
| Whole misses / 1,341 mentions              |    268 | 442 |          289 |              115 |
| Partial misses / 1,341 mentions            |    581 | 130 |           64 |              515 |
| Positives with any miss / 864              |    551 | 410 |           78 |              219 |
| Clean controls changed / 864               |    340 |   3 |            1 |              338 |
| Positives with unmarked text changed / 864 |    396 |  66 |           24 |              354 |

A cleared partial miss can become either full coverage or a whole
miss. A changed control counts once regardless of how much text
changed. On positives, touching visible text outside the annotations
is a proxy for damaging technical content. It does not establish that
the log became unusable.

The aggregate improvement in documents with any miss also depended on
presentation. On whole blocks Nym cleared 188 such documents and added
four. On plain text it cleared two and added 69. The 447 plain mentions
produced ten whole misses and one partial with GLiNER, against 66 and
25 with Nym. Of the 66 whole misses, 63 were new. Nym still reduced
plain control alarms from 125 to three out of 288.

### How much worse is a whole miss?

As a sensitivity check after the study, suppose a partial miss costs
one unit and a whole miss costs _w_ units. Set aside technical damage
and count each mention separately. Across all nine renderings Nym
added 174 whole misses and avoided 451 partial misses. The change in
cost is therefore `174 × w − 451`. At twice the cost Nym wins. At
three times the cost GLiNER wins. The break-even value is about 2.59.

That number describes a choice of workload as much as a choice of
model. On whole blocks alone the break-even value is 31.9, from
319 fewer partial misses and ten more whole misses. On plain text
GLiNER had fewer of both. We have no empirical reason to assign a
fixed price to a surviving surname. In a small team it may identify
someone as readily as a full name.

## What could we fix?

The stage comparison tells us where to look for missing coverage.
We ran separate experiments to test specific explanations. We do not
know how many errors on the withheld panel these mechanisms explain.

### Changing only what the models read reversed the ranking

We had a second way to test whether an engineering choice could
determine the winner. In the first panel we gave each model a copy
of the input without terminal styling. We mapped the predicted
positions back to the original and let the same engine process
the original text with all control characters intact. This time the
models could change their predictions. We held the documents, resolver
and desktop score fixed.

On the [same 687 whole-block mentions](../desktop-transfer.csv),
GLiNER went from 161 whole misses to 42, Nym from 156 to 139. Nym's
five-mention advantage became a 97-mention deficit. The visible text
alone looked promising as model input, but across all nine renderings
that change also introduced 29 new whole misses and 76 new control
alarms for GLiNER. We kept it experimental.

### GLiNER could point at the wrong word with identical model scores

The GLiNER adapter splits the input into words. Its tokenizer can emit
no tokens for an isolated escape character. The code assigning indices
to encoded words skipped that character, while the table mapping
predictions back to the source retained it. A prediction could land one
word early.

In a [controlled replay](../desktop-transfer.md#holding-every-model-input-fixed),
we moved an isolated escape character from the end of each development
document to the beginning. We checked that all model input tensors
were identical and decoded the same array of model scores twice. With
the character at the end, three of 192 positives retained identifying
text. At the beginning, **186 of 192** did. Counting only encoded words
when mapping predictions back to the source brought the count back to
three. The model had received identical evidence in both positions.

The [coordinate correction](../gliner-coordinates.csv) also introduced
24 new alarms on 192 controls and cleared one. In a separate
[test with complete terminal commands](../desktop-grid.csv), it
recovered 616 whole misses and introduced none. Three previously
covered documents nevertheless exposed parts of a name. We rejected
the change as tested.

### Nym could miss a name in context and find it on its own

On a [separate set of constructed sentences](../context-results.md#what-was-the-token-classifier-doing),
Nym missed 414 rendered mentions entirely. In a native replay, none of
the aligned tokens containing letters had a winning given-name, surname
or company label in those misses. The replay matched the desktop
proposal boundaries and final records, though some scores differed.
Reading the sentence alone produced the exact boundaries in 191 of
those cases.

We already had an experimental second reading of individual lines for
person names. Extending it to organizations recovered another 41 whole
misses on that set. It also replaced the technical label `Output Channel`
in three controls. Those 41 recoveries involved only four companies,
and the three alarms shared one layout. The [candidate](../context-results.md#testing-the-extra-organization-reading)
failed our requirement of no new control alarms.

These are different engineering problems. GLiNER's decoder had useful
scores and attached them to the wrong text. In Nym's case, a downstream
filter looking only at winning identity labels had no proposal over
the missing letters to reconsider.

## How this relates to earlier work

The [Text Anonymization Benchmark](https://aclanthology.org/2022.cl-4.19/)
of Pilán et al. (2022, §6) requires masking all mentions of an entity
for entity-level recall and separately evaluates the utility of retained
text. Our mention counts deliberately keep repeated occurrences separate
so that we can see which occurrence gained or lost coverage. They do
not establish that a person is anonymous.

Two related studies help interpret the results. In Java software
artifacts, [Falcão and Canedo (2026, §4.2)](https://link.springer.com/article/10.1007/s10664-026-10919-y)
measured how often a judge rejected true positives from a fixed candidate
pool. Here a resolver can also join fragments and add references, so we
track both losses and gains at the original offsets. In clinical notes,
[Kline et al. (2026, Table 5)](https://link.springer.com/article/10.1007/s41666-026-00262-8)
reported a configuration that left more residual entities in fewer
notes. The distinction between affected documents and individual misses
also matters for debugging logs.

Our use of multiple renderings follows the logic of invariance tests in
[CheckList](https://aclanthology.org/2020.acl-main.442/) (Ribeiro et al.,
2020). Adding terminal styling should preserve which names need
protection. Recording intermediate ranges lets us investigate a failed
test even when both workers still report a miss somewhere in the document.

## The desktop decision and its limits

Before the comparison we [prioritized whole misses](../desktop-choice.md#decision-protocol--december-20-before-the-comparison)
and required comparable protection before switching. We kept GLiNER
X-Small as the default and Nym Small as an experimental candidate.
The plain-text regressions were decisive. A team that reviews every
output by hand might reasonably put more weight on the number of
documents requiring edits or on retaining technical labels. We did
not measure human review time.

Both panels were generated, each in a single authoring run. They
shared a renderer, and the same names appeared in multiple contexts.
The second panel tested a prediction on unseen content, with familiar
transformations. Its family counts give us a way to check sensitivity
to the mix. They supply no sampling distribution for everyday use, so
we report the observed counts without population confidence intervals.
The ranking also depends on the policies we tested. We did not tune
both systems to the same false-alarm rate. Finally, coverage cannot
rule out identification through context or a revealing pattern of
substitutions.

The next comparison most likely to change our decision would give
both workers the same budget for altering clean documents. We would
choose settings on development data, freeze them, then record whole
and partial misses on new incidents from different authors and
applications. We would still report the names each system newly
exposes. A smaller total can coexist with a recurring failure on one
kind of input.

## Reproducibility

The [first panel](../../../scripts/studies/independent-dec20.json),
[worker commands](../desktop-transfer.md#worker-controls-and-replication)
and [trace procedure](../desktop-transfer.md#repeating-the-trace)
are in the repository. The original workers were built at `1acd460`.
The trace build at `8f6254f` reproduced their outputs. The example at
the beginning uses the second rendered input, index 1, in the
`independent` suite. Slice the original input at each adapter
`trace[1]` range and each final `records[1].ranges` interval.

The replication ran at `ab2c3a1` with that preserved trace build. We
verified all 14 [asset hashes](../sealed-assets.sha256). Four fresh
Electron processes ran the two workers with and without tracing, using
Electron 44.12.2, Node 24.18.0 and six WebAssembly threads on an Apple
M1 Pro. All 6,912 requests completed without fallback, invalid output
or retry. The traced and ordinary results matched, as did 3,456 local
replays. The machine was shared, so we draw no timing conclusions.

The second panel and per-input traces remain outside version control.
An independent rerun needs the original file. The
[protocol](../sealed-protocol.md#reproduction) and
[verification record](../sealed-results.md#verification-and-reproduction)
give the commands, checks and digests. The aggregate arithmetic can be
checked from the repository alone. Run this from the repository root
with Python 3 to recover the two gap changes, the replication's paired
losses and gains, and the illustrative cost thresholds.

```python
import csv
from pathlib import Path

def rows(name):
    with (Path("docs/research") / name).open(encoding="utf-8", newline="") as f:
        return {r["group"]: r for r in csv.DictReader(f)}

for name in ("replication-history.csv", "sealed-stages.csv"):
    r = rows(name)["block"]
    start = int(r["nA"]) - int(r["gA"])
    end = int(r["nF"]) - int(r["gF"])
    print(name, start, end, round(100 * (end - start) / int(r["marks"]), 2))

flow = rows("sealed-flows.csv")["block"]
for model in ("g", "n"):
    print(model, int(flow[model + "Lost"]), int(flow[model + "Gained"]))

desktop = rows("sealed-desktop.csv")
for group in ("all", "block"):
    r = desktop[group]
    extra = int(r["afterWhole"]) - int(r["beforeWhole"])
    avoided = int(r["beforePartial"]) - int(r["afterPartial"])
    print(group, round(avoided / extra, 2))
```
