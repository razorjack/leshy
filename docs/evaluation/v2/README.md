# Leshy benchmark edition 2 · Independent accuracy results

**GLiNER X-Small had the fewest whole misses on plain text. Nym Small
preserved far more technical content.** The deciding errors for both
pipelines were organizations. Adding terminal color to the same incidents
changed the comparison substantially. Neither clean-input behavior nor
a plain-text ranking predicted what happened to styled logs.

These are session 1 research results from **shakuras, AMD Ryzen 9 5950X,
Linux x64, 64 GB RAM**, with Node 24.18.0 and ONNX Runtime 1.27.0.
The experiment used the edition 1 adapters, original model files,
[fixed cutoffs](../v1/runtime.csv) and current Leshy resolver. These
are offline integrations. See the [application results](application.md)
for Desktop, the browser demo and experimental Nym on these cases.
See the [separate Ryzen timings](timing.md) for native adapters and workers.
The [December 17 archive](../v1/README.md) remains unchanged.

## Plain text on the same 94 pairs

Three authors supplied 96 incident pairs across English, German and
Polish. Each pair has a positive example and a related technical control.
Two pairs were incomplete for Privacy Filter. This table restricts
every native track to the 94 pairs that succeeded on every scheduled
track, including the four WebAssembly checks. There are 136 clear
sensitive occurrences in this subset. The authors marked 148 technical strings
on the positive side of these pairs. The additional ambiguous marks
are scored separately.

Whole means that no identifying letter or number was covered. Partial
means that some were still visible at their source positions. Full
requires every letter and number to be covered. An alarm is a control
with any change to its text. A damaged technical string has at least one
source unit replaced in a positive document. None of these measures
alone establishes anonymity.

| Native adapter        | Whole before | Whole after | Partial after | Full after | Changed controls | Technical strings touched |
| --------------------- | -----------: | ----------: | ------------: | ---------: | ---------------: | ------------------------: |
| Rules alone           |          136 |          96 |             0 |         40 |                1 |                         0 |
| GLiNER X-Small        |            2 |           1 |             1 |        134 |               67 |                        37 |
| Newmean Small         |           12 |          13 |             5 |        118 |               24 |                         3 |
| Newmean Large         |           10 |          10 |             2 |        124 |               21 |                         2 |
| BalticML              |           14 |          12 |            13 |        111 |               39 |                        31 |
| Newmean Nano          |           14 |          12 |             5 |        119 |               36 |                         7 |
| Newmean Medium        |           18 |          18 |             1 |        117 |               15 |                         2 |
| Nym Small             |            0 |           2 |             3 |        131 |                3 |                         2 |
| Nym Base              |            2 |           4 |             0 |        132 |                5 |                         1 |
| GLiNER Multi PII      |           17 |          39 |            14 |         83 |               62 |                        67 |
| Multilang             |           16 |          18 |            29 |         89 |                8 |                         3 |
| OpenAI Privacy Filter |           52 |          38 |             3 |         95 |                5 |                         5 |

The rules-only row starts without proposals. BalticML, Multilang and
Privacy Filter have no organization class. Multilang and Multi PII do
not list Polish. Their scores include these cases because people can
still paste them into Leshy. See [coverage by entity and language](transitions.csv)
before comparing models.

## Why the model and the final text tell different stories

For this direct comparison GLiNER X-Small and Nym Small completed
**all 96 pairs**. These results include 139 clear occurrences and
152 technical strings on positives. The denominator here is larger
than in the all-model table.

- **The order on whole misses reversed.** Nym Small initially missed
  zero and GLiNER missed two. After resolution Nym missed two and
  GLiNER missed one. GLiNER recovered both addresses that its proposals
  missed but lost a previously covered organization. Nym lost two
  organizations. Both final pipelines fully covered all 65 clear
  personal names.
- **An unchanged total hid opposite outcomes.** Nym Small fully
  covered 134 mentions both before and after the resolver. Two partials
  became full while two full mentions became whole misses. The
  pipeline gained four identifying letters or numbers and lost 33.
- **The control difference was much larger.** Nym Small changed three
  controls compared with GLiNER's 68. All three of those controls
  also changed under GLiNER. On positives Nym touched two
  marked technical strings and GLiNER touched 37. The engines replaced
  42 and 562 unmarked UTF-16 units respectively.
- **The privacy comparison is uncertain.** Moving from GLiNER to Nym
  left 93 incidents unchanged on identifying positions. Three lost
  coverage and none gained. Giving each incident equal weight,
  the mean whole-miss fraction increased by 1.04 percentage points
  (paired bootstrap range 0 to 3.13 points). The change in control
  alarms was −67.71 points (−75.00 to −59.38). Omitting a single
  family or author could reduce the miss difference to zero.
  The large control difference persisted under every omission.

Ten ambiguous occurrences were excluded from those endpoints. In this
small separate group native GLiNER X-Small missed two and Nym Small
missed five. The intended roles came from the fixture authors.

## When the presentation changes

The following rows use the same 139 clear mentions. Both X-Small
adapters completed all 96 pairs in each view. A positive with any
uncovered identifying letter or number counts once in the last column.

| GLiNER X-Small                        | Whole | Partial | Full | Positives with exposure |
| ------------------------------------- | ----: | ------: | ---: | ----------------------: |
| Native, plain                         |     1 |       1 |  137 |                       2 |
| Native, whole block colored           |     5 |      92 |   42 |                      71 |
| Native, individual marks colored      |    83 |      15 |   41 |                      72 |
| Native, early in log                  |     4 |       2 |  133 |                       5 |
| Native, late in log                   |     4 |       1 |  134 |                       4 |
| WebAssembly, plain                    |     1 |       1 |  137 |                       2 |
| WebAssembly, whole block colored      |     5 |      92 |   42 |                      71 |
| WebAssembly, individual marks colored |    85 |      14 |   40 |                      72 |
| WebAssembly, early in log             |     4 |       1 |  134 |                       4 |
| WebAssembly, late in log              |     4 |       2 |  133 |                       5 |

Whole-block color and individually colored marks yielded almost the
same native full count, 42 versus 41. The second presentation left
83 mentions completely visible compared with five in the first.
Counting full matches or affected documents alone hides this difference.
Individual coloring reveals annotation boundaries and is a stress test.
Whole-block styling reveals none. The [earlier coordinate study](../../research/coordinates/README.md)
provides a possible mechanism. This run made no coordinate repair.

On both long placements GLiNER X-Small proposals covered at least
one identifying character of every clear mention. In each placement
the final pipeline wholly exposed four previously full mentions.
In the plain to early comparison on native GLiNER, three incidents
lost coverage, with 68 additional letters or numbers exposed. The
deterministic trace is one type of surrounding context.

## Where the comparison stops

Of 11,136 scheduled requests, 10,362 produced results and 774 failed
alignment. No request failed the 256-token limit. Long inputs for
single-window classifiers were excluded by design.

- Both original Nym adapters failed every colored request, accounting
  for 768 failures. No all-model common subset exists for either
  colored view. Zeros in empty rows mean no observations. They must
  never appear as perfect scores. These failures apply to the historical
  adapters only. An offline replay of tokenizer alignment on Ryzen
  put the first mismatch at an ESC character for all 768 requests.
  The models never saw these inputs.
- OpenAI Privacy Filter failed on two positives and one control in
  each of the plain and block views. Its 38 plain whole misses on 136
  evaluated clear marks imply a range of 38 to 41 across all 139.
  No failed control counted as unchanged.
- The [backend discrepancy](../../research/edition2/README.md) also
  appeared on new incidents. On all plain pairs, Multi PII on native
  ONNX missed 39 mentions and changed 64 controls. WebAssembly missed
  30 and changed 14. It changed 84 positive outputs relative to native.
  Some cases got worse. Twenty-seven incidents only gained identifying
  coverage, 13 only lost it and three did both. For X-Small, six
  positive strings differed between backends even though coverage of
  every identifying position was identical.
- The 12 repeated-reference groups on plain text offered 11 exact
  comparisons for GLiNER X-Small and ten for Nym Small. Neither had
  differing fakes within those eligible groups. This narrow check
  cannot establish alias consistency or correct Keep behavior. Across
  the other views, Newmean Nano yielded different fakes in one of
  ten eligible whole-block groups. The aggregate does not establish
  why they differed.

**Follow-up.** The [application replay](application.md) tested all
five views, repeated references, edits, corrections and fallback.
The experimental Nym worker processed all 384 colored requests that
its historical Small adapter failed. Keep the desktop default unchanged
during evaluation. The [quiet runs](timing.md) measured latency and native process memory separately.
These synthetic data do not determine the mix of formats users paste.

## Evidence and reproduction

- [Frozen protocol](../../research/edition2/independent/protocol.md)
  and [methods, commands and field definitions](../../research/edition2/independent/methods.md)
- [Aggregate report from Ryzen](ryzen.json.gz) and [export verifier](../../../scripts/edition2/panel-export.ts)
- [Per-track and common scores](scores.csv), [state transitions and slices](transitions.csv),
  [request support](support.csv) and [paired differences with sensitivity ranges](contrasts.csv)
- [Paired historical rerun](../../research/edition2/bridge.md) on the
  older 600 and 1,920 documents with both engines on Ryzen

Case definitions and the manifest are public synthetic research
artifacts. Future tuning makes this panel a regression set for that
work. Preserve this evaluation revision and collect new material for
future independent claims.
