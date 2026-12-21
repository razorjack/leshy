# Does the pipeline change which desktop model misses fewer names?

On December 21 the pipeline narrowed GLiNER X-Small's lead from 66 to
10 wholly missed mentions out of 447 on a fresh synthetic panel. The
[predeclared prediction](sealed-protocol.md) held. **The ranking reversal
from the earlier panel did not replicate on the primary comparison.**
Nym Small overtook GLiNER only on the standalone subset of the three
whole-block placements.

This supports keeping GLiNER as the [desktop default](desktop-choice.md)
under the existing priority on whole misses. The study tests a specific
prediction about two frozen pipelines. It cannot determine which types
of input users paste or how they value different kinds of errors.

## Where the gap changed

The primary comparison styles the entire incident without identifying
individual names. A whole miss means no Unicode letter or number in the
annotation was covered by any source span. Organization connectors count.
Positive gaps mean Nym missed more. Gaps below are counts. The change is
the final gap minus the adapter gap divided by mentions, in percentage
points. The post-policy whole counts matched the adapter counts for both
systems in all rows shown.

| Presentation       | Mentions | Adapter G / N | Final G / N | Gap before | Gap after | Change (pp) |
| ------------------ | -------: | ------------: | ----------: | ---------: | --------: | ----------: |
| **Whole block**    |  **447** |   **27 / 93** | **64 / 74** |    **+66** |   **+10** |  **−12.53** |
| Block alone        |      149 |       10 / 22 |     22 / 16 |        +12 |        −6 |      −12.08 |
| Block early        |      149 |        9 / 40 |     21 / 34 |        +31 |       +13 |      −12.08 |
| Block late         |      149 |        8 / 31 |     21 / 24 |        +23 |        +3 |      −13.42 |
| Both styles        |      894 |     202 / 417 |   258 / 376 |       +215 |      +118 |      −10.85 |
| Individual targets |      447 |     175 / 324 |   194 / 302 |       +149 |      +108 |       −9.17 |
| Plain              |      447 |        4 / 84 |     10 / 66 |        +80 |       +56 |       −5.37 |
| All                |    1,341 |     206 / 501 |   268 / 442 |       +295 |      +174 |       −9.02 |

The [stage table](sealed-stages.csv) includes each placement, family
and planned omission. Groups overlap. Target styling supplies exact
boundaries. Early and late placements insert the incident after 4 or
23 lines of a 27-line trace. Standalone versus embedded also changes
the surrounding text and length, so this is not a pure position test.

The [paired changes](sealed-flows.csv) explain the primary shift.
GLiNER lost the last covered letter or number on 43 mentions and
recovered at least one on six. Nym lost none and recovered 19.
GLiNER's net losses therefore account for 37 of the 56 mentions
by which its lead shrank.
Counting only Nym's recoveries would miss most of the effect. These
are changes across the complete pipeline. They do not identify which
individual rule caused a loss. Recovery can still leave a partial miss.

### How stable was the ranking?

Across 96 incidents the primary gap moved toward Nym on 14, stayed
unchanged on 81 and moved toward GLiNER on one. Equal incident weights
gave +13.72 to +1.85 pp (change −11.86). Equal family weights gave
+14.16 to +1.12 pp (change −13.04). With mention weights the gaps
were +14.77 and +2.24 pp.

| Omitted family | Mentions left | Adapter gap | Final gap | Change (pp) |
| -------------- | ------------: | ----------: | --------: | ----------: |
| axd            |           414 |         +62 |        +5 |      −13.77 |
| dsz            |           414 |         +66 |       +10 |      −13.53 |
| gvp            |           408 |         +62 |       +10 |      −12.75 |
| kxv            |           411 |         +61 |        +5 |      −13.63 |
| lhb            |           408 |         +63 |       +13 |      −12.25 |
| nrc            |           405 |         +53 |        −3 |      −13.83 |
| qbl            |           411 |         +62 |       +12 |      −12.17 |
| rqe            |           417 |         +59 |       +19 |       −9.59 |
| ufn            |           405 |         +59 |        +3 |      −13.83 |
| vtw            |           414 |         +66 |       +19 |      −11.35 |
| yjk            |           402 |         +52 |        +9 |      −10.70 |
| ztm            |           408 |         +61 |        +8 |      −12.99 |

Dropping any single family retained the direction of movement. Only
omitting `nrc` reversed the final mention ranking. That family contributed
a gap of +13 at both stages and zero change. A family that contributes
nothing to the change can still determine the winner.

In the [December 20 rehearsal](replication-history.csv) the block gap
went from +69 to −2 over 687 mentions (−10.33 pp). The historical winner
changed with weighting. In the new panel it did not, when retaining all
families. The historical two-style gap also changed sign (+108 to −20),
unlike the new one. The two panels have different authorship and mixes.
We keep them separate. Neither supports a population interval.

## What the document flag misses

These are final **source** states with GLiNER in rows and Nym in columns.
Each cell gives the primary count followed by the count over all nine
renderings. Full coverage requires all marked letters and numbers.
Partial means at least one was covered and at least one survived.

| GLiNER to Nym |   Covered | Partial |    Whole |
| ------------- | --------: | ------: | -------: |
| Covered       |  26 / 391 |  1 / 27 |   3 / 74 |
| Partial       | 269 / 300 | 29 / 66 | 55 / 215 |
| Whole         |   44 / 78 |  4 / 37 | 16 / 153 |

Nym fully covered 44 block mentions that GLiNER wholly missed. The
reverse occurred only three times. Yet Nym had ten more whole misses
because 55 partial misses became whole and only four went the other way.

A document with an existing partial or whole miss cannot become newly
unsafe when another covered mention becomes a whole miss. Count each
initially covered mention beside such a miss as one opportunity.

| Group and direction | Hidden losses / opportunities | Affected incidents / eligible | Affected / all |
| ------------------- | ----------------------------: | ----------------------------: | -------------: |
| Block G to N        |                        0 / 12 |                         0 / 3 |         0 / 96 |
| Block N to G        |                        7 / 46 |                        2 / 14 |         2 / 96 |
| All G to N          |                        5 / 27 |                        5 / 10 |         5 / 96 |
| All N to G          |                      26 / 119 |                       10 / 23 |        10 / 96 |

We verified every surviving letter and number of whole misses against
the copied portions of the replayed exports. Coverage alone cannot
certify that a pseudonym conceals the source identity.

## Desktop decision

The [desktop scorer](sealed-desktop.csv) handles connectors and output
collisions separately from the source analysis. Here the two scores
agree on whole counts in the table. The transitions below use desktop
outcomes. New and cleared compare GLiNER with Nym on the same input.

| All presentations               | GLiNER | Nym | New | Cleared |
| ------------------------------- | -----: | --: | --: | ------: |
| Whole misses / 1,341 mentions   |    268 | 442 | 289 |     115 |
| Partial misses / 1,341 mentions |    581 | 130 |  64 |     515 |
| Unsafe / 864 positives          |    551 | 410 |  78 |     219 |
| False alarms / 864 controls     |    340 |   3 |   1 |     338 |
| Mixed damage / 864 positives    |    396 |  66 |  24 |     354 |

A whole miss clears if any identifying coverage returns. Leaving the
partial category can mean either full coverage or a whole miss. A document
clears only when all its marked mentions pass the desktop score. Mixed
damage means replacing visible unmarked text on a positive. It is a
proxy because the technical controls are separate documents. The paired
changes lost 3,357 marked UTF-16 units and gained 3,888. They damaged
181 visible unmarked units and restored 8,079. Result digests differed
on 1,062 of 1,728 inputs.

The plain subset matters for the product decision. GLiNER had 10 whole
and one partial miss, Nym 66 and 25. Nym made 69 plain positives newly
unsafe and resolved two, while cutting control alarms from 125 to three.
On whole-block styling Nym made four newly unsafe and resolved 188.
Across all renderings Nym had fewer whole misses on 21 incidents, more
on 60 and tied on 15. Fewer unsafe documents and materially better
preservation coexist with recurring complete exposures. Keep Nym as an
experimental candidate. Neither pipeline is reliable on styled inputs.

## Adding a correct prediction can uncover a later reference

We appended a score-one, correctly typed span after policy, one edit
at a time, on the three block placements and standalone plain input.
Of 596 planned targets per system, GLiNER already had 123 exact matches
and Nym had 392. We skipped those and kept unchanged outputs. Strict
partial overlap means the proposal adds at least one uncovered letter
or number to a partly overlapping set of predictions.

The primary result was **one affected incident out of 88 eligible**
for GLiNER. Two of 406 strict edits lost a letter or number on another
mention, both across lines. Only 235 edits in 36 incidents had another
mention with any letter or number covered before the edit. The remaining
edits still count in the primary denominator.

| Pipeline and stratum | Edits | Incidents | At-risk edits | Changed results | Other losses | Newly safe |
| -------------------- | ----: | --------: | ------------: | --------------: | -----------: | ---------: |
| GLiNER strict        |   406 |        88 |           235 |             394 |            2 |        172 |
| Other partial        |    13 |         5 |             0 |               4 |            0 |          0 |
| Disjoint             |    29 |         8 |            16 |              29 |            0 |          8 |
| Already covered      |    25 |        19 |            14 |               8 |            0 |          0 |
| Nym strict           |    43 |        21 |            21 |              43 |            0 |         36 |
| Other partial        |     4 |         3 |             1 |               4 |            0 |          0 |
| Disjoint             |   112 |        27 |            53 |              93 |            0 |         51 |
| Already covered      |    45 |        13 |            14 |               2 |            0 |          0 |

The [edit table](sealed-additions.csv) counts incidents separately
within each stratum. Already covered spans lacked an exact typed match.
An at-risk edit need not have a reference on another line. Eligibility
varies by pipeline. Nym had no losses in 43 strict edits, with another
mention at risk in only nine incidents. The absence of disjoint losses
here is compatible with the [constructed examples](repeat-interventions.md).
No edit made a previously safe document unsafe. There were 22 GLiNER
edits that newly touched unmarked text and none for Nym.

We inspected both losses in a fresh replay. In incident
`392ed43325ff35`, the full name follows a preposition. The original
person span included that word and the given name. After adding the
full name, the final span included all three words. The given name
became an interior word. The [name index](../../src/core/detect/variants.ts)
uses the first and last words for standalone matches. The later
five-letter reference had no direct prediction covering it.

| Block placement | Added span | Original span | Resulting span | Later reference      |
| --------------- | ---------- | ------------- | -------------- | -------------------- |
| Alone           | [83,97)    | [78,88)       | [78,97)        | [200,205) exposed    |
| Early           | [233,247)  | [228,238)     | [228,247)      | [350,355) exposed    |
| Late            | [956,970)  | [951,961)     | [956,970)      | [1073,1078) retained |

These are half-open UTF-16 source offsets. Each loss gained nine marked
units on the full name and lost five elsewhere. The document stayed
unsafe because another annotation already had a gap. The late case
had different competing predictions. Its exact final boundary retained
the reference. This pattern is consistent with the index mechanism.
The experiment isolates the effect of adding a span. A separate
intervention would be needed to isolate the effect of the index.

Undo restored all 677 original records and repeating the two losses
reproduced the edited records. No raw union lost coverage or expanded
outside the target. Adding the same predictions to empty semantic lists
produced no other-mention letter losses. These controls distinguish the
observed interaction from simple range union. Deletions require separate
testing.

## Verification and reproduction

The [protocol](sealed-protocol.md) was committed at `6c56351` before
the panel was supplied. The author held back the file until then. This
was one separate GPT Pro authoring run with twelve opaque families of
eight pairs each. We matched the [manifest](blind-manifest.txt) on the
original bytes before parsing, validated the schema, roles, unique
documents and renderer round trips, then inspected the first pair per
family in file order before inference. No questionable labels, exclusions
or protocol deviations were recorded. We retained all 80 person and 69
organization marks and their 149 technical controls. The 1,728 inputs
are repeated presentations of 96 pairs.

All 14 [build hashes](sealed-assets.sha256) matched. We ran at clean
`ab2c3a1` with the preserved `8f6254f` build and the frozen GLiNER
and cached Nym trial 147 settings. Four fresh Electron processes
completed 6,912 requests with no fallback, invalid result or retry.
Both traced passes matched their ordinary runs. All 3,456 local
baseline replays matched their workers. A separate offset recount
matched all 86 stage groups, including the incident signs, omission
checks and hidden losses. The reporting helper was added after the
replay. It reads completed ledgers and never selects predictions.

Use the [frozen commands](sealed-protocol.md#reproduction) with the
original panel, which remains outside version control along with traces
and per-input ledgers. Reproduction requires that file. Timings and
recipes are local under `.benchmark/timings/sealed-*`. Conditions were
shared on AC power. The first pass went from nominal to fair thermal
state and the remaining passes started and ended fair. We make no
speed comparison.

```sh
node scripts/studies/sealed-summary.ts "$dir/report" > "$dir/additions.csv"
node scripts/studies/sealed-summary.ts "$dir/report" "$dir/gliner.json" "$dir/nym-cache.json" > "$dir/flows.csv"
cmp "$dir/report-desktop.csv" docs/research/sealed-desktop.csv
cmp "$dir/report-stages.csv" docs/research/sealed-stages.csv
cmp "$dir/additions.csv" docs/research/sealed-additions.csv
cmp "$dir/flows.csv" docs/research/sealed-flows.csv
```

The following SHA-256 digests identify the rendered corpus, adapter
traces, worker results and edit plans. The replay wrote and hashed both
plans before applying any edits.

```text
corpus    e011f5a59e0155f2a4b70c6f3f8d4c11e8ef538bb95aeb8b736f4eb615edf4b7
G trace   8c8701c5a3df8082a20ce1c4bdef39eceb0a054b5cc52a02da253e390c20024a
G outputs e8c896c021c51677efb103034cb431081b4af5ee862228d502193052ece139df
G plan    38ac9bccc9bfe89350e80e1b1a696b0709b39ae86f8c5229905f33c7636c8e7a
N trace   a21cdc4db6b93833e6c15f6ca850fc2384deb288f3cf4a4af60ae01ffbba3f3b
N outputs 4af8938f173f2f9d9ab2333e579bdbe928ef6770a6255c9310725d3ad0a2a64b
N plan    4e05ed6a28438b0642d5d12d730262f3f63208918eab3816751337c1dc39bf36
```
