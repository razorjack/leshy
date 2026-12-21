# How much does an alarm cap cost?

On our synthetic [development incidents](../../../scripts/studies/desktop-incidents.ts),
GLiNER X-Small with aligned word coordinates had the fewest whole
misses at the default settings. With a 10% cap on changed controls
during training, Nym Small had fewer whole misses on the omitted
examples. **The cap changed which system we would choose here.** It
also changed how the systems failed. This study does not estimate
which operating point users would prefer.

## Development experiment

The [plan](../budget-protocol.md) at `a86a114` fixes the grid, objective
and split. We use 192 incident and control pairs in three formats. The
same 464 names and organizations occur in each format. The 1,392
rendered mentions include repeated values. Full, partial and whole
refer to coverage of all, some or none of the annotated letters and
numbers. An alarm means any edit in a clean control. We count one
alarm even if the worker edited several labels.

We applied an additional minimum score to each adapter's decoded spans,
before Nym's desktop policy and before the shared engine. This cannot
bring back a discarded candidate. It leaves structural rules and
propagation active. A cutoff of zero leaves defaults intact. Infinity
removes all proposals. Lookups for original and aligned GLiNER use
the same model scores. Nym uses the experimental worker's adapter and
policy. See the [full curves](curve.csv), [fold choices](choices.csv)
and [omitted-cell totals by format](held.csv).

Each fold trains on 324 pairs and scores 36 pairs with disjoint layouts
and identity groups. Other combinations are omitted in that fold.
All three representations travel together. Every example is tested
once. The 16 training sets overlap. No fold is a new independent panel.

| Pipeline        |   Training cap | Alarms / 576 |  Full | Partial | Whole | New whole vs own default |
| --------------- | -------------: | -----------: | ----: | ------: | ----: | -----------------------: |
| Original GLiNER |        Default |          254 |   551 |     398 |   443 |                        0 |
| Original GLiNER |            10% |           53 |   523 |     364 |   505 |                       62 |
| Aligned GLiNER  |        Default |          281 | 1,336 |      13 |    43 |                        0 |
| Aligned GLiNER  |            10% |           53 | 1,001 |      12 |   379 |                      336 |
| Nym Small       | Default or 10% |           16 | 1,123 |     124 |   145 |                        0 |

GLiNER exceeded 10% on seven of 16 test cells in each version. Nym
exceeded it on one. No model recovered a whole miss at the primary cap.
Of the 336 new whole misses for aligned GLiNER, 279 occurred under
individual highlighting, 27 under whole-block color and 30 on plain
text. Even on plain text alone, the whole-miss ordering changed from
3 versus 11 at defaults to 33 versus 11. The cutoff was selected on
the three-format mixture. That does not tell us what a cutoff fitted
on plain text alone would do.

### What changes with the budget?

| Training cap | Original GLiNER alarms / whole | Aligned GLiNER alarms / whole | Nym alarms / whole |
| ------------ | -----------------------------: | ----------------------------: | -----------------: |
| 5%           |                       30 / 585 |                      29 / 508 |           16 / 145 |
| 10%          |                       53 / 505 |                      53 / 379 |           16 / 145 |
| 20%          |                       96 / 469 |                      96 / 236 |           16 / 145 |
| 35%          |                      183 / 454 |                     179 / 141 |           16 / 145 |
| 50%          |                      254 / 444 |                      271 / 55 |           16 / 145 |

The two best systems change places between the tested 20% and 35%
caps on whole misses. The 35% margin is four mentions. There is no
reason to expect the same boundary on another corpus. The Nym floor
stayed at zero for the primary cap. Even the 5% cap left its outputs
unchanged. The grid only tightens each system's existing policy.

## Retrospective sensitivity checks

At a fixed additional floor of 0.85, aligned GLiNER changed exactly
16 controls, matching Nym's count. It missed 591 mentions entirely
against Nym's 145. We identified this match **after** reading the
full curve. We did not match which controls changed or how much
damage each edit did.

Allowing a separate floor for each of person, organization and address
increased the search from 25 to 15,625 combinations per pipeline.
The same objective breaks ties lexicographically in that order. The
examples contain no marked addresses. This experiment cannot assess
address protection. See the [sensitivity results](sensitivity.csv).
The shared-floor subset independently reproduces all 16 original
choices at 10% for each pipeline.

| Per-label floors | Alarms / 576 | Whole | Partial | Test cells over 10% |
| ---------------- | -----------: | ----: | ------: | ------------------: |
| Original GLiNER  |           69 |   479 |     381 |                   9 |
| Aligned GLiNER   |           76 |   220 |      14 |                   9 |
| Nym Small        |           16 |   145 |     124 |                   1 |

More flexible thresholds reduced whole misses for aligned GLiNER
but exceeded the cap in aggregate. It now had **fewer incomplete
mentions** than Nym (234 versus 269) despite 75 more whole misses.

### Frozen settings for retrospective transfer

Use only the six `full` rows of the sensitivity table. Fit on all
development examples with a 10% cap, then carry each choice unchanged
to both previously opened panels. Compare against defaults. Report
all formats and the paired transitions to Nym. Count each historical
placement and keep the two panels separate. No threshold selection
on either panel. These are familiar incidents, not blind evidence.

The [first panel](independent.csv) and [second panel](sealed.csv) each
include 864 controls. Count 2,061 and 1,341 rendered mentions
respectively. We committed the settings at `2f62ba7`. All default
counts reconcile with the [earlier replay](../coordinates/README.md).

| Policy          | Person / organization / address | First alarms | First whole | Second alarms | Second whole |
| --------------- | ------------------------------- | -----------: | ----------: | ------------: | -----------: |
| Original GLiNER | Defaults                        |          406 |         593 |           340 |          268 |
| Original GLiNER | 0.75 each                       |           28 |       1,223 |            21 |          610 |
| Original GLiNER | 0.60 / 0.75 / 0.55              |          141 |         895 |            74 |          455 |
| Aligned GLiNER  | Defaults                        |          429 |         181 |           319 |           86 |
| Aligned GLiNER  | 0.75 each                       |           36 |       1,108 |            21 |          554 |
| Aligned GLiNER  | 0.50 / 0.80 / 0.65              |          153 |         539 |            79 |          315 |
| Nym Small       | All three fits kept defaults    |           86 |         670 |             3 |          442 |

With one shared cutoff, Nym left fewer mentions wholly exposed on
both panels. With per-label cutoffs, aligned GLiNER left fewer on
both, but the cost varied. The first panel exceeded the cap at
153/864 (17.7%). The second stayed under it at 79/864 (9.1%).
Nym changed only 3/864 (0.35%) on the second. A common ceiling
still allowed very different levels of technical damage.

**The GLiNER advantage with per-label thresholds depended on the
highlighted values.** Relative to Nym, aligned GLiNER had 23 and 13
more whole misses in plain text, one and three fewer on whole blocks,
and 153 and 137 fewer under individual highlighting. Omitting that
last format changes the preferred policy on both panels. We do not
know how often users paste these formats.

For example, the second panel had 71 versus 74 whole misses on
whole blocks. Switching from aligned GLiNER to Nym recovered 49 and
introduced 52. Of the 52, 51 had previously been fully covered. A
three-mention difference in totals hides 101 changes of state across
the whole-miss boundary. The two-letter columns in the transfer files
give the row policy first and Nym second. C, P and W denote covered,
partial and whole. The other change counts compare the policy with
its own default. The results are deterministic replays, with no new
independent incidents.

## Transfer to the public benchmark

The [Edition 2 replay](application.csv) changes the conclusion a second
time. On the first two panels the per-label rule missed fewer mentions
than Nym across three formats. Here it missed **54 versus 23** in the
corresponding three views. It also changed 76 versus nine of 288 clean
controls. Even the individually colored view favored Nym on whole misses.
The earlier lead on that format did not transfer.

We reused the frozen choices without fitting on the published results.
Each row covers the same 96 synthetic incidents, 96 paired controls and
139 unambiguous mentions (65 people, 44 organizations and 30 addresses).
The entries are whole misses and changed controls. Early and late place
the incident in a longer log. They are separate diagnostics.

| System                        |  Plain | Whole block | Each value |   Early |    Late |
| ----------------------------- | -----: | ----------: | ---------: | ------: | ------: |
| Shipping GLiNER               | 1 / 62 |      5 / 62 |    85 / 50 |  4 / 61 |  4 / 70 |
| Aligned GLiNER                | 1 / 62 |      1 / 63 |     3 / 51 |  4 / 61 |  4 / 70 |
| Aligned with shared floor     | 1 / 21 |      1 / 19 |     73 / 6 | 15 / 15 | 11 / 23 |
| Aligned with per-label floors | 5 / 29 |      5 / 33 |    44 / 14 | 15 / 18 | 12 / 26 |
| Nym Small                     |  1 / 4 |       1 / 4 |     21 / 1 |   4 / 2 |   3 / 2 |

On individually colored text the per-label pipeline and Nym fully
covered almost the same number of mentions (93 and 95). Only 68 were
fully covered by both. Switching to Nym would recover some coverage
on 35 whole misses, introduce 12 and leave nine unchanged as whole
misses. Organizations explain most of the difference in totals.
Aligned GLiNER with per-label floors missed 34 organizations and ten
people. Nym missed seven organizations and 14 people. Neither missed
an address entirely in this view. The sample contains too few distinct
addresses to establish that the address cutoff transfers safely.

The [CSV](application.csv) compares positions and new or recovered
whole misses with each model's archived default, including **original**
GLiNER as the reference for aligned lookup. The state matrix compares
each row with Nym. Damage counts touched technical annotations on the
positive side, separate from clean controls. All five views reuse the
same underlying incidents. We knew the default results before this
analysis. Authors, templates, highlighting conventions and the mix of
types vary across panels, so the data cannot isolate a single reason
for the reversal.

For both default tracks the complete result hashes for all five views
matched the [Ryzen Electron archive](../../evaluation/v2/application.json.gz).
This checks 960 outputs per track on the Mac through Node WebAssembly.
It says nothing about native CPU inference or speed. The aligned and
filtered runs are local counterfactuals.

## Reproduction

Run at this study's revision using Node 24.18.0 on macOS arm64 with
verified local model files. Node WebAssembly used ONNX Runtime 1.27.0
and six threads. These are shared-load accuracy runs. No latency
measurement applies. Both adapters completed 1,152 inputs. The ordered
corpus digest is `1657f1236c83314982c2350eba5c9f748970bc2cca05e0985ae0037a8709b61d`.
The capture digest including window hashes is
`a73cc3cc99af61ec7f46a12d73ea8e88115aeaf863838e79b0d5bfa600107cbf`.

```sh
dir=$(mktemp -d .benchmark/budgets.XXXXXX)
node scripts/studies/budget-capture.ts budget "$dir/budget.json"
node scripts/studies/budget-replay.ts "$dir/budget.json" "$dir"
node scripts/studies/budget-fit.ts "$dir/budget.json" "$dir"
```

For each historical panel use the corresponding paired GLiNER capture
and Nym trace from the [coordinate replay](../coordinates/README.md#verification-and-reproduction).
Set `suite` to `independent` or `sealed`. The latter requires the
original panel under `LESHY_SEALED_PANEL`. No incident text is exported.

```sh
node scripts/studies/budget-transfer.ts "$dir" "$suite" "$dir/pair.jsonl" "$n"
npm run test -- tests/alarm-budget.test.ts
```

The two formats overlapping the older Electron incident runs gave
identical replacement ranges on all 768 inputs per default pipeline.
GLiNER matched all result hashes and Nym matched 766. The two
exceptions were individually styled repeats. Replaying those Nym
predictions with the historical engine restored both hashes. See
the [later change to repeat ownership](../context-owner.md).

For the public panel use the same directory containing `sensitivity.csv`.
The ordered corpus and capture digests are
`bde3491e7553dee50f30f0ea104fbc3c5d7f463c627e7f79f3623c0dba35c1e8`
and `c26f748cf9ff1193ce706d04328f3922bd5356cc3fa783e8b02fdc6e6ca9811c`.

```sh
node scripts/studies/budget-application.ts "$dir/application.json" capture
node scripts/studies/budget-application.ts "$dir/application.json" "$dir"
cmp "$dir/application.csv" docs/research/budgets/application.csv
```
