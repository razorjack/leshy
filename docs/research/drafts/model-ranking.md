# Does the Best Model Stay the Best After Engineering the Pipeline?

_A paired study of GLiNER X-Small and Nym Small in Leshy Desktop_

_Working draft v0.2 · Revised December 22, 2026_

## Abstract

We compared two local detectors on synthetic debugging logs. We
followed each name from the text ranges the detector proposed to
the ranges Leshy replaced. A whole miss means every letter and
digit in the name fell outside those ranges. When a terminal color
command wrapped an entire incident, GLiNER X-Small started with
69 fewer whole misses than Nym Small and finished with two more
across 687 name occurrences.

Before opening a second panel, we predicted that processing the
proposals would again narrow GLiNER's lead. It fell from 66 to ten
across 447 occurrences. GLiNER stayed ahead on this panel. We traced
most of its losses to a word lookup error that could shift predictions
one word early after a terminal escape character. **Leshy Desktop
v0.9.1 uses this original lookup.** The correction remains experimental.

In a retrospective replay with identical GLiNER scores, correcting
the lookup left GLiNER ahead on both panels. Its lead fell from 136
to 112 on the first and from 87 to 66 on the second. On the second
panel, Nym's downstream processing accounted for 19 of the 21
mentions by which the gap narrowed. The shift was similar on plain text.

GLiNER also changed more clean examples. Which system missed fewer
names depended on how we limited those edits and which formats we
tested. These results compare two integrations. Even the first
measurement includes model-specific processing.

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

A terminal command set the text color before the first character
and a reset followed the last. Each cell shows the source text a
detector selected or Leshy replaced. The symbol ∅ means that no
replacement touched the name. The last column shows where two
systems agreed, both at proposal time and in the final export.

| Mention          | Original GLiNER proposal | Original GLiNER final | Corrected GLiNER and Nym, proposal and final |
| ---------------- | ------------------------ | --------------------- | -------------------------------------------- |
| Speaker          | `> Lina O'`              | ∅                     | `Lina O'Rell`                                |
| First reference  | `if Benji`               | `if Benji`            | `Benji Cairn`                                |
| Second reference | `mute Benji`             | `mute Benji`          | `Benji Cairn`                                |

The original GLiNER worker proposed a range for every mention. The
export still contained the speaker's full name and both copies of
the other person's surname. It also lost `if` and `mute`. The latter
matters in a bug report about how to reproduce an audio problem.
Nym covered all three occurrences exactly. GLiNER did too when we
later replayed the same scores with the corrected word lookup.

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
3. **Final replacements.** The [redaction engine](../../../src/core/engine.ts)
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
values that should survive.

Under the project maintainer's direction, Codex agents designed and
ran the studies locally and drafted this article. GPT Pro and Claude
provided feedback on drafts. A separate Codex agent wrote the
[first panel](../desktop-transfer.md#transfer) in a fresh context
under instructions to avoid the detector code, earlier examples and
results. We froze the workers before opening the panel. We developed
the stage comparison after seeing the initial results, so we treat
that comparison as exploratory.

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

These results include the original GLiNER adapter error. In the
[fixed-score replay](#what-changed-when-we-corrected-the-word-lookup),
correcting the lookup restored full coverage to 41 of the 43 mentions
that lost their last covered character on the second panel's blocks.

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
The GLiNER results here include the word lookup error.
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
whole misses and its fully covered mentions**, the latter from 16 to 30.
Nym went from 321 fully covered mentions to 339. The two adapters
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

One further [retrospective check by role](../observations.md#the-mix-of-people-and-organizations-can-change-the-winner-on-styled-blocks)
helps explain the difference between panels. In the original block
results, Nym missed fewer people on both panels, by 27 and 25 mentions.
GLiNER missed fewer organizations, by 25 and 35. People made up 69% of
the first panel and 54% of the second. Reweighting the second panel to
the first panel's mix would put Nym ahead by 1.83 percentage points
without changing a single within-role result.

## What changed when we corrected the word lookup?

The initially surprising result was how often GLiNER proposed part
of a name together with the preceding word. We investigated after
opening both panels. We specified the [replay](../coordinate-protocol.md)
before running the following comparison. It is a retrospective test
of a mechanism on known examples.

GLiNER's [adapter](../../../src/core/detect/semantic/gliner/processor.ts)
splits a document into words. An isolated escape
character can produce no tokens. The model's word indices skipped the
empty word, but the lookup table used to reconstruct source positions
retained it. After one such character the same prediction could land
one word early. In the opening example, `mute` took the place of
`Cairn` in the range.

We ran inference once per window and decoded each score array twice.
Only the second lookup skipped words that contributed no tokens.
The score grid and its padding stayed fixed. The lookup precedes
overlap selection, so a change can also affect which proposals survive.
The original decode reproduced the archived GLiNER proposal boundaries.
We used the original engine for the replay and verified its uncorrected
outputs against the worker records. We could compare the two decodes
on identical scores in memory. We had not saved the original Electron
logits.

| Whole blocks          | GLiNER whole misses, adapter → final | Nym whole misses, adapter → final | Change in lead |
| --------------------- | -----------------------------------: | --------------------------------: | -------------: |
| Exploration, original |                             96 → 158 |                         165 → 156 |       +69 → −2 |
| Exploration, aligned  |                              29 → 44 |                         165 → 156 |    +136 → +112 |
| Replication, original |                              27 → 64 |                           93 → 74 |      +66 → +10 |
| Replication, aligned  |                                6 → 8 |                           93 → 74 |      +87 → +66 |

The original reversal disappeared. On the first panel the lead
shrank by 24 mentions after alignment, compared with 71 before.
On the second it shrank by 21 instead of 56. This time **19 of the
21 came from Nym recoveries**. The remaining two were GLiNER's net
loss. Counting the direction of change alone would have suggested
the same explanation before and after the correction.

The [replay predictions](../coordinates/README.md#december-21-predictions)
included a comparison with plain text. On panel two the change in
the gap was −4.70 percentage points after alignment, close to the
plain-text change of −5.37 points. The shift on aligned blocks remained
negative when weighting incidents equally (−3.65 points) or families
equally (−4.88). Eight incidents moved toward Nym, one toward GLiNER
and 87 tied. The similar shift on plain text gives us little reason
to attribute the remaining change to styling. Its size also depends
on where we start counting. Nym already joins tokens and completes
some surnames before we record its first proposals. Its contextual
detectors run afterward.

![Of 447 replication mentions on whole blocks, the original GLiNER worker covered 30 in full, the corrected replay covered 435 and Nym covered 339.](lookup-coverage.svg)

_Figure 2. Each bar partitions the same 447 mentions by coverage.
Full means every letter and number was covered. Partial and whole
refer to misses. Both GLiNER decodes used identical model scores.
The [figure generator](../../../scripts/studies/ranking-figure.ts)
reads the archived counts._

### How the misplaced ranges became misses

On the second panel, a filter that rejects noisy predictions removed
41 of the 43 GLiNER matches that lost their last covered character.
Disabling its punctuation check with the old coordinates reduced
whole misses from 64 to 22. Full coverage stayed at 30, and 30 more
positive documents lost unmarked text. The model was still pointing
at fragments. With aligned coordinates and the filter intact, 41 of
the original 43 losses instead ended fully covered.

Nym also received different treatment downstream. Feeding its same
proposals through the GLiNER resolver settings yielded 87 whole misses.
Removing the score checks on isolated guesses brought that to 80.
Nym's full configuration, including contextual detectors, finished at 74. The scores are on different scales. This [policy swap](../coordinates/README.md#model-specific-decisions)
measures dependence on the configuration, not how the models would
perform if calibrated alike.

### What the remaining text looked like

Each row below uses the same 447 rendered mentions on the second
panel. A partial miss with an intact word leaves at least one complete
run of letters or numbers untouched. Even a short connector counts.
The [mask recount](../coordinates/sealed-roles.csv) uses the source
definition throughout.

| Presentation      | Integration           | Full | Partial | Of those, intact word | Whole |
| ----------------- | --------------------- | ---: | ------: | --------------------: | ----: |
| Plain             | GLiNER, either lookup |  436 |       1 |                     1 |    10 |
| Plain             | Nym                   |  356 |      25 |                    21 |    66 |
| Whole block       | GLiNER, original      |   30 |     353 |                   353 |    64 |
| Whole block       | GLiNER, aligned       |  435 |       4 |                     4 |     8 |
| Whole block       | Nym                   |  339 |      34 |                    30 |    74 |
| Individual values | GLiNER, original      |   26 |     227 |                   227 |   194 |
| Individual values | GLiNER, aligned       |  323 |      56 |                    56 |    68 |
| Individual values | Nym                   |   74 |      71 |                    59 |   302 |

The 353 original partial block misses all left an intact word. On
plain text GLiNER had just one partial miss. With individual styling
the corrected lookup helped, but the lead over Nym shrank by **more**
during processing, from 287 to 234 mentions, compared with 149 to 108
before alignment. The effect of correcting the lookup depended on
where the terminal inserted its commands.

### Why the corrected lookup is still experimental

On second-panel blocks, alignment [cleared 59 whole misses](../coordinates/README.md#what-still-fails)
and introduced three, all placements of one organization. The number
of altered controls fell from 123 to 122, with 14 newly altered and
15 restored. The first panel added three new whole misses on blocks
and eight on individually highlighted values.

Across the two panels, the correction left **14 previously protected
occurrences entirely exposed**. Six had been fully covered and eight
partially covered. A [follow-up repair](../boundaries/README.md#boundary-repairs)
covered all 14 in full, but replaced additional text in 119 controls
that already had an alarm. Counting only the number of altered
documents would have hidden that cost. We want a repair that preserves
existing protection and passes an independent check for damage to
technical text before changing the desktop lookup.

## Which mistakes would a switch introduce?

We return here to the **original worker implementations**, the ones
available for the desktop decision.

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

## What if both systems face the same false-alarm cap?

We conducted a [separate development experiment](../budgets/README.md)
after the coordinate study. We allowed each system to change at most
10% of clean examples during calibration. That ceiling is illustrative.
We did not survey users about acceptable review costs.

For each of 192 development pairs we tested plain text, whole-block
color and individual highlighting. We tried 25 choices for pruning
decoded spans before downstream processing. The [grid](../budget-protocol.md)
stepped by 0.05 from zero to 0.95, then tested 0.975, 0.99, 0.995,
0.999 and discarding every proposal. Zero kept the defaults. Raising
the cutoff could remove proposals but could never restore one the
adapter had discarded.

Among settings within the cap we minimized whole misses, then partial
misses, then alarms, preferring less pruning in a tie. Each of 16 folds
omitted both the test layouts and the test identity groups from
calibration. Each pair contributed one out-of-fold result per presentation.

**The same ceiling produced different alarm counts.** On the omitted
examples, aligned GLiNER went from 281 to 53 altered controls out of
the 576 tested. Its whole misses rose from 43 to 379 of 1,392 mentions.
The [paired counts](../budgets/held.csv) show 336 new whole misses
and none recovered. Individual highlighting accounted for 279 of
the new misses. Nym stayed at 16 alarms and 145 whole misses. Even
on plain text, the ordering changed from three versus 11 whole misses
to 33 versus 11.

### What happens at the same number of alarms?

We found one exact match **after inspecting the full development
data**. With a single extra cutoff of 0.85, aligned GLiNER changed
16 controls, as did Nym at its defaults. GLiNER missed 591 mentions
entirely and Nym missed 145. This comparison matches the count alone.
The systems could change different controls or remove different amounts
of text. We selected this point on the same examples we scored, so it
cannot tell us whether the match would hold on new incidents.

![Whole misses against changed controls on the pooled development set. At 16 changed controls, aligned GLiNER missed 591 mentions and Nym missed 145.](alarm-tradeoff.svg)

_Figure 3. Each point shows one fixed cutoff applied to all 576
controls and 1,392 mentions. The right panel enlarges the low-alarm
region. Some cutoffs produced identical counts. The [generator](../../../scripts/studies/budget-figure.ts)
reads the [full sweep](../budgets/curve.csv). The out-of-fold results
above combine cutoffs chosen separately in each fold._

### Does the choice of thresholds transfer?

Allowing separate cutoffs for people, organizations and addresses
expanded the search from 25 to 15,625 combinations per system. On
the omitted examples, aligned GLiNER now had 220 whole misses and
76 alarms out of 576 controls, exceeding the 10% cap. A finer grid
could change which cutoffs win. The development set contained no
marked addresses, so we cannot assess address protection.

For the transfer test we fitted both policies on the full development
set and [froze the choices](../budgets/sensitivity.csv) before
replaying them on the two familiar panels. Neither panel participated
in fitting. We already knew their original outcomes.

| Integration and additional cutoff    | Exploration whole / 2,061 | Alarms / 864 | Replication whole / 1,341 | Alarms / 864 |
| ------------------------------------ | ------------------------: | -----------: | ------------------------: | -----------: |
| Aligned GLiNER, none                 |                       181 |          429 |                        86 |          319 |
| Aligned GLiNER, 0.75 for every label |                     1,108 |           36 |                       554 |           21 |
| Aligned GLiNER, 0.50 / 0.80 / 0.65   |                       539 |          153 |                       315 |           79 |
| Nym, both fits kept defaults         |                       670 |           86 |                       442 |            3 |

The single cutoff favored Nym on whole misses on both panels.
Separate cutoffs favored aligned GLiNER on both, but it changed
17.7% of clean examples on the first panel and 9.1% on the second.
**Setting the same training ceiling did not match the observed
alarm rates.** And the GLiNER advantage with per-label cutoffs came
from the individually highlighted examples. Removing that diagnostic
format put Nym ahead on both panels.

On [replication blocks](../budgets/sealed.csv), aligned GLiNER with
per-label cutoffs had 71 whole misses and Nym had 74. Switching to
Nym would recover at least part of 49 and introduce 52. Of the latter,
51 had been fully covered. A difference of three in totals concealed
101 changes across the whole-miss boundary.

We then applied the same frozen choices to the [public benchmark
incidents](../budgets/README.md#transfer-to-the-public-benchmark).
Here even individual highlighting favored Nym on whole misses. The
per-label GLiNER pipeline fully covered 93 of 139 mentions and Nym
covered 95, but only 68 were fully covered by both. GLiNER left 44
entirely exposed, including 34 organizations. Nym left 21 entirely
exposed, including seven organizations. The public benchmark used
different incidents and styling. We cannot attribute the reversal
to either change alone.

![Of 139 individually highlighted values in the public panel, 68 were fully covered by both systems. Switching to Nym introduced 12 whole misses and restored some coverage on 35.](paired-coverage.svg)

_Figure 4. Read across a row to see where each GLiNER outcome ended
up under Nym. Of the 93 fully covered values, 14 became partial misses
and 11 became whole misses. The [generator](../../../scripts/studies/paired-figure.ts)
checks both margins against the archived results._

We checked one formatting difference directly. We [reordered the two
parameters](../style-order/README.md) that make text bold and magenta.
The rendered words, their offsets and model input dimensions stayed
the same. Changing only the commands on **technical terms** changed
which characters were covered in 11 sensitive mentions with aligned
GLiNER at defaults and seven with Nym. Holding each stream of model
predictions fixed eliminated those differences. When the styling
wrapped the entire incident instead, reordering the opening parameters
changed no sensitive coverage in either system. Where formatting
occurs matters to this comparison.

## What else could we fix?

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

The [isolated escape experiment](../desktop-transfer.md#holding-every-model-input-fixed)
separated a change in input from a change in mapping. Moving an escape
character from the end of each development document to the beginning
left every input tensor identical. The number of positives with
surviving identifying text went from three to 186 of 192. Counting
only encoded words in the lookup brought it back to three. The
[correction](../gliner-coordinates.csv) also introduced 24 new control
alarms and cleared one.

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

### Does a standalone surname refer to the same person?

A later [surname experiment](../help-observer/README.md#is-the-same-person-recognized-in-a-different-sentence)
helps explain why repeated names deserve their own controls. We paired
a declared full name with a standalone surname. When both referred to
one person, GLiNER and Nym missed the surname entirely in two and
three of 640 cases, respectively. When the surname belonged to someone
else, GLiNER missed 117 and Nym missed 420. In 407 of those 420 cases,
Nym proposed nothing over the surname. Testing only repeated identities
would have concealed that difference. These five short English
constructions are a stress test. We do not know their frequency in
real logs.

## How this relates to earlier work

The [Text Anonymization Benchmark](https://aclanthology.org/2022.cl-4.19/)
of Pilán et al. (2022, §§6.2 and 6.3) requires masking all mentions of an entity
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
The plain-text results were decisive. On the second panel, switching
would have raised whole misses from ten to 66 of 447 occurrences.
The [lookup error](#why-the-corrected-lookup-is-still-experimental)
remains in the released application. A team that reviews every output
by hand might reasonably put more weight on the number of
documents requiring edits or on retaining technical labels. We did
not measure human review time.

Both panels were generated, each in a single authoring run. They
shared a renderer, and the same names appeared in multiple contexts.
The second panel tested a prediction on unseen content, with familiar
transformations. Its family counts give us a way to check sensitivity
to the mix. They supply no sampling distribution for everyday use, so
we report the observed counts without population confidence intervals.
The ranking also depends on the policies we tested. We imposed a
common ceiling during calibration but did not achieve equal alarm
rates on the historical panels. Finally, coverage cannot
rule out identification through context or a revealing pattern of
substitutions.

The next comparison needs independently authored incidents with new
formats, including addresses, and a calibration sample that resembles
the intended workload. We would freeze a policy and a tolerated
deviation from its alarm budget before opening the evaluation data.
If the policies miss that tolerance, we would report the failure
and keep the paired exposure counts. A winner at an alarm rate the
application cannot accept would not justify switching.

## Reproducibility

The [coordinate replay](../coordinates/README.md#verification-and-reproduction)
documents both lookups, window digests and stage interventions. The
[budget study](../budgets/README.md#reproduction) uses the later
engine at `4deccdd`, including a change to styled replacement ownership.
Its default full, partial, whole and control totals reconcile with the
original studies. The comparisons use source coverage unless explicitly
labeled as desktop scores. The [replication report](../sealed-results.md)
retains the planned outcomes, including negative findings.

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
with Python 3 to recover the gap changes, paired losses and gains,
illustrative cost thresholds, matched alarm counts and transfer comparison.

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

def table(name):
    with (Path("docs/research") / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))

for r in table("budgets/curve.csv"):
    if r["format"] == "all" and (r["track"], r["floor"]) in {
        ("aligned", "0.85"), ("nym", "0")
    }:
        assert int(r["alarms"]) == 16
        print(r["track"], r["alarms"], r["whole"])

for panel in ("independent", "sealed"):
    arms = table(f"coordinates/{panel}-arms.csv")
    block = {r["arm"]: r for r in arms if r["format"] == "block"}
    for arm in ("original", "aligned"):
        gaps = [int(block["nym"][key]) - int(block[arm][key])
                for key in ("adapterWhole", "whole")]
        print(panel, arm, gaps, "shift", gaps[1] - gaps[0])

    for r in table(f"budgets/{panel}.csv"):
        if r["track"] != "aligned" or r["policy"] != "labels":
            continue
        recovered = int(r["WC"]) + int(r["WP"])
        introduced = int(r["CW"]) + int(r["PW"])
        print(panel, r["format"], r["alarms"], r["whole"],
              "switch to Nym", recovered, introduced)
```
