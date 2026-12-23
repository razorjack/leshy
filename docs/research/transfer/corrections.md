# Removing a false positive, three ways

[Protocol](../transfer-protocol.md) · [Earlier experiment](../repeat-evidence/README.md) · [Reproduction](README.md)

A prediction about a technical label can be wrong locally and useful
elsewhere. We deleted individual predictions, exercised the desktop
Keep action and simulated restoring a single occurrence after detection.
These operations answer different questions.

## Independent cases

Three fresh author contexts received a schema and separate prompts for
[UI](../../../scripts/studies/independent-ui.json),
[operations](../../../scripts/studies/independent-ops.json) and
[data](../../../scripts/studies/independent-data.json) incidents.
They were instructed to work without repository files, detector code
or predictions. The authors used the same model family. This is a new
set of deliberately solicited collisions, with no independent human
adjudication. Some people and handles are improbable.

The 48 cases contain 42 distinct labels. Five cases repeat a label from
the [earlier list](../../../scripts/studies/remote-cases.ts) (`ui01`,
`ui03`, `ops04`, `data01`, `data05`). None of the nine affected desktop
deletion cases used those labels. Each source supplies a technical and
a personal reading of a two-word string, a reference line and an unrelated
name. We varied the reference (exact, joined, last word, unrelated)
and the line order. That gives eight views per role per source. Only
the 384 technical views enter deletion and Keep. Both sets of 384 enter
the selector screen.

## Delete a proposal

For each [input](documents.csv) we excluded lines crossed by any
decoded proposal. We deleted each proposal wholly inside the technical
line once, holding the others and their order fixed. This includes
proposals outside the technical label. For Nym the deletion precedes
its desktop policy. We measured identifying letters and numbers on
the other line using source offsets. At risk means at least one such
position was covered before deletion. The strict denominator also
requires a related spelling and a deleted proposal overlapping the
label. A cleaner label has fewer covered positions after deletion.

| Adapter          | Crossed inputs | Eligible inputs | [Deletions](deletions.csv) | At risk | Strict | Cleaner labels, all trials | Losses | Affected inputs / sources |
| ---------------- | -------------: | --------------: | -------------------------: | ------: | -----: | -------------------------: | -----: | ------------------------: |
| Desktop GLiNER   |              7 |             371 |                        629 |     582 |    258 |                        209 |     21 |                    21 / 9 |
| Demo Newmean     |              4 |             178 |                        211 |     171 |    116 |                        122 |     44 |                   43 / 18 |
| Experimental Nym |              0 |             278 |                        310 |     286 |    186 |                        132 |     16 |                    16 / 9 |

Every loss was in the strict subset, reduced label coverage and started
from a fully covered reference. The entire technical line returned to
its original text on 14, 37 and 10 loss trials respectively. The desktop
losses involved four UI, four operations and one data case. Different
proposals create different opportunities for each system. Do not rank
models by these counts or treat views as independent observations.

| Adapter | Exact losses | Joined | Last word | Unrelated losses / at risk | Whole misses after loss | Partial |
| ------- | -----------: | -----: | --------: | -------------------------: | ----------------------: | ------: |
| GLiNER  |            8 |     10 |         3 |                    0 / 142 |                      21 |       0 |
| Newmean |            6 |     26 |        12 |                     0 / 44 |                      36 |       8 |
| Nym     |            1 |      9 |         6 |                     0 / 81 |                      10 |       6 |

On each [loss trial](mechanism.csv) we then kept all proposals and
withheld the settled spans overlapping the deleted proposal from repeat
discovery alone. That reproduced the exact post-deletion reference mask
in every trial here. The earlier generator had [20 exceptions for
Newmean](../repeat-evidence/README.md). Finally we retained all evidence
and removed the final replacements inside the known technical line just
before generation. Both the technical input line and the baseline
scrubbed reference line were recovered exactly on every loss trial.
No crossing occurred in these interventions. This last result requires
knowing which line is purely technical.

## Try to identify the safe boundary

Both [selectors](selectors.csv) use the text alone, apply on both lines
and run after detection. An edit crossing a candidate boundary vetoes
the entire candidate. The broad selector finds two-word strings inside
matching ASCII quotes. The narrow one also requires a preceding key
from the fixed [list](../../../scripts/studies/transfer/incidents.ts).

| Adapter | Quotes, technical views improved / 384 | Quotes, personal views losing coverage / 384 | With key, same two counts |
| ------- | -------------------------------------: | -------------------------------------------: | ------------------------: |
| GLiNER  |                                    151 |                                          152 |                     8 / 0 |
| Newmean |                                    103 |                                          125 |                     8 / 0 |
| Nym     |                                    138 |                                          151 |                     8 / 0 |

No surviving fake changed and no reference on the other line lost
coverage. The broad rule still exposed the local private value. The
narrow rule matched only `data01` in its technical role. It had zero
opportunities on private counterparts and missed all nine affected
desktop cases. Neither result supports automatic release.

## Use the real Keep setting

We added the [Keep test](follow-up.md) after seeing the deletions.
For every desktop replacement exactly covering the specified technical
label, pass its source string to Keep, then remove it. There were
347 [eligible requests](keep.csv) across 47 sources. Every request
restored the selected label. The [desktop checks](keep-worker.json)
verified baseline, Keep and undo against the replay. On `ops01` and
`ui02`, we also checked both controls in the renderer.

| Other spelling | Requests | At risk | Fully covered → whole miss | With restored evidence, still missed among losses |
| -------------- | -------: | ------: | -------------------------: | ------------------------------------------------: |
| Exact          |       92 |      92 |                         92 |                                                92 |
| Joined         |       89 |      86 |                         10 |                                                 0 |
| Last word      |       81 |      67 |                          1 |                                                 0 |
| Unrelated      |       85 |      85 |                          0 |                                                 0 |

Keep applies to the selected value throughout the input. Report the 92
identical matches separately. In the other 11 losses (seven sources)
the selected string occurs nowhere on the reference line.

### Matching deletion to Keep

After review, we joined [deletions](deletions.csv) to [Keep](keep.csv)
by source ID, reference spelling condition and line order. Require
desktop GLiNER, identical baseline coverage with at least one covered
position, and a deleted proposal exactly spanning the label in the
[rendered input](../../../scripts/studies/transfer/incidents.ts).
Keep already requires a final replacement with those bounds. Compare
whether any position lost coverage, irrespective of other output changes.

| Spelling  | At risk under Keep | Matched | Loss under both | Keep alone | Deletion alone | Neither |
| --------- | -----------------: | ------: | --------------: | ---------: | -------------: | ------: |
| Exact     |                 92 |      91 |               8 |         83 |              0 |       0 |
| Joined    |                 86 |      85 |              10 |          0 |              0 |      75 |
| Last word |                 67 |      67 |               1 |          0 |              0 |      66 |
| Unrelated |                 85 |      84 |               0 |          0 |              0 |      84 |

The 153 joined and last-word opportunities span 44 sources.
`data07` joined, technical line first, had a crossing proposal and
was excluded from deletion. In the other direction, both last-word
orders of `ops16` lost protection when deleting just `Fox`. Neither
offered Keep on `Kit Fox`. The initial report incorrectly treated
those two unavailable comparisons as disagreements. The agreement
on the matched subset concerns binary loss on one reference only.

### Exchange the evidence

In the [reciprocal experiment](keep-plan.md), we exchanged only the
settled spans overlapping the selected occurrence at the call to
[repeat discovery](../../../src/core/detect/resolve.ts). The Keep
setting for that run still determined protected ranges. Before Keep
340 requests had one such span and seven had none. After Keep none
had one. There were no crossings. Both unmodified outputs had to match
the earlier hashes.

In the 11 different-spelling losses, withholding this evidence alone
reproduced the exact other line seen with Keep. Supplying it while
Keep stayed active restored the entire original scrubbed line. In
the other 244 nonidentical requests the **target mask** stayed the same.
We initially reported that the whole line was unchanged. [Line hashes](../revision/lines.csv)
show one exception at index 610, where the fake for Friday changed.
Across all 347 [exchanges](exchange.csv), the selected label's coverage
followed the Keep setting. Withholding alone exposed ten of 92 identical
references. Returning evidence under Keep left all 92 identical references
visible. These two mechanisms can act on the same input.

### Which line came first?

Counting [requests](keep.csv) by order after seeing the losses,
eight of the 11 had the technical line first. Three had the personal
line first. These were reversals of three of the eight. The other
five reversals included three protected references that stayed
protected, one already visible and one with no eligible technical
selection. This leaves eight distinct source and spelling pairs
across seven source cases. The counts show that a release can occur
in either direction. They do not measure an order effect on a common
set of eligible requests.

## Simulate a single occurrence

For the [scope test](scope-plan.md), suppress only the selected final
replacement before generation. Under each of two salts, every other
source range, type and fake stayed identical on all 347 [requests](scope.csv).
The second salt was `independent-transfer-second-seed`. We searched
the actual other output line for the literal reference. It was present
on 17 baselines, newly present on 103 Keep requests and newly present
on zero scoped releases, agreeing with the position losses. A visible
technical phrase may still give away a person's spelling. This check
neither measures inference by a reader nor validates handling of edits
to the document.

On [Edition 2](public-keep.csv) we tried every distinct actual replacement
string wholly within a technical annotation, once per positive document
per view. That includes partial matches. We tried 34 plain, four block,
ten individually highlighted, 27 early and 28 late requests across 42
source incidents. All 103 reduced technical damage. Of 97 with some
prior unambiguous sensitive coverage, none lost a position. This agrees
with the zero losses in [192 desktop deletion trials](../repeat-evidence/README.md#public-incidents-and-joint-deletions)
on the same panel. Neither test estimates prevalence in user documents.

### Did the benchmark contain this kind of collision?

We [specified](opportunity-plan.md) a retrospective check of the
[spelling relations](opportunities.csv). All 96 exact, 96 joined
and 96 last-word technical views in our constructed study matched
their intended relation on another line. No unrelated reference did.
On Edition 2, none of 103 technical selections matched an unambiguous
sensitive mention in its document by any of these relations. Neither
did any of the 152 complete technical marks across the plain positives.
Even splitting into maximal runs of Unicode letters and numbers after
NFC and lowercasing found no shared token in either public group.
We removed SGR controls before comparing text.

Only 12 selections and 28 complete marks had even one such sensitive
mention starting on a different line. The benchmark can test other
failures, but it contains no direct test of the spelling collisions
we constructed. Zero losses here do not constrain their prevalence.

## What else became visible?

We [specified](review-plan.md) an exploratory preview for a single
correction on an unchanged document. The [simulation](../../../scripts/studies/transfer/review.ts)
uses no annotations to decide what to show. Group the old replacements
whose complete source text equals the chosen value as direct matches.
Then list other old ranges if any previously covered letter or number
is now outside replacements. A broader comparator lists any other
old range whose boundaries, type or fake changed. Counts refer to
requests with at least one such range. We also count how many individual
ranges the narrower preview would have to show.

| Set                                           | Requests | Any other change | Other releases | Ranges released | Sources with any release |
| --------------------------------------------- | -------: | ---------------: | -------------: | --------------: | -----------------------: |
| [Collision selections](review.csv)            |      347 |               12 |             11 |              14 |                        7 |
| [Edition 2](review-public.csv), clean         |      464 |               12 |             12 |              32 |                        7 |
| Positive, selected inside technical mark      |      103 |                3 |              3 |              13 |                        3 |
| Positive, selected overlapping sensitive mark |      578 |               22 |              4 |               5 |                        2 |
| Positive, other                               |      188 |                0 |              0 |               0 |                        0 |

On the collision set the 11 notices included all 87 newly exposed
reference positions outside the direct group. All 92 exact cases had
two direct matches. On Edition 2 we tried every distinct baseline
replacement string, even values no reasonable reviewer might keep.
The 464 clean requests came from 305 documents across 88 source cases.
The 869 positive requests came from 455 documents across 96 cases.
We included ambiguous marks when classifying selected strings and
excluded them when scoring loss. No positive selection belonged to both
the technical and sensitive subsets.

Two details emerged after examining the notices.

- In three views of `c17`, restoring `Retry Queue` restored 11
  lowercase instances of `queue` in repeated filler per request.
  Grouping identical released strings within each clean request would
  reduce 32 rows to 12. It would leave all 14 collision rows separate.
- The only other marked losses on Edition 2 were two views of `c22`,
  each losing ten letters. The selected `Firma Haferton AG` already
  included the sensitive organization. Another literal occurrence lay
  under an edit with different boundaries. None of the 20 newly uncovered
  letters outside the direct group lay outside the literal selected
  string, whereas all 87 did in the collision study. We added the
  literal containment and grouping counts after seeing these examples.

An independent per-position comparison checks the range calculation.
Finding a previously covered letter that is now visible is true by
construction. It does not show that the letter is sensitive or that
a person would act on the notice. This preview cannot discover earlier
misses, exposures within a direct match or information inferred from
fakes. It assumes the same input revision throughout.

## Can the app keep the selected text?

In 16 Edition 2 requests the full worker result after Keep was identical
to the baseline. We checked the [entire worker series](review-worker.json)
and tried these 16 via both [desktop controls](review-controls.json).
In every UI trial the value appeared in the Kept list but the displayed
output stayed unchanged. Nine were on clean documents. For example, on
the clean `a01` plain input, `sn HEAD` remained replaced inside the Git
command. These are results on the shipping engine, separate from the
[rejected separator prototype](../separator-validation/README.md).

Our [follow-up](boundary-plan.md) checked every source unit of every
old replacement equal to the selected string. Include punctuation and
spaces. Count a request as incomplete if any such unit remains replaced.
Compare unselected ranges, types and fakes in source coordinates. Score
newly exposed unambiguous sensitive letters and numbers outside those
selected ranges separately.

| Intervention                | Incomplete, Edition 2 / 1,333 | Other edits changed | Other sensitive losses | Incomplete, collisions / 347 | Other edits changed | Other sensitive losses |
| --------------------------- | ----------------------------: | ------------------: | ---------------------: | ---------------------------: | ------------------: | ---------------------: |
| Shipping Keep               |                            18 |                  37 |                      2 |                            0 |                  12 |                     11 |
| Keep plus early protection  |                             0 |                  40 |                      2 |                            0 |                  12 |                     11 |
| Remove the final group only |                             0 |                   0 |                      0 |                            0 |                   0 |                      0 |

These are requests, including repeated views. The 18 incomplete requests
come from seven source cases. Seventeen retained coverage throughout
the selected group, including one where other edits changed. One
restored only one of two selected occurrences. The 16 identical results
alone therefore undercounted failed corrections.

The [resolver](../../../src/core/detect/resolve.ts) checks candidate
text against Keep before merging. In the [traces](boundary.csv), none
of the selected occurrences in the 18 failures matched a candidate at
the same bounds then. In 17 requests a matching range existed after
the merge and weak-guess filter. Missing an early match was insufficient
to predict failure. Another 138 requests lacked at least one early
match and still fully restored the group.

The [research hooks](../../../scripts/studies/transfer/boundary-hook.ts)
run only in the replay process on the original input. We verified
baseline and Keep hashes for every request. Adding the exact selected
ranges to protected regions before merging fixed the local failures
but retained the other losses. The alternative ran with Keep off
and suppressed only the final replacements in the exact group. Every
other range, type and fake survived here. This changes the scope
of the action. In a retrospective check, 15 longer replacements also
contained the selected string across 14 Edition 2 requests. All 15
retained their bounds in the late intervention, compared with twelve
under Keep. Neither experiment covers a sequence of edits or how to
apply an old correction to a different revision.
