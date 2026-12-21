# What changes when GLiNER looks up the right word?

Keep GLiNER X-Small as the desktop default. Hold the coordinate patch
for further work. Correcting one lookup restored full coverage on most
whole-block incidents, but some previously protected text became visible.
Nym Small trial 147 still makes far fewer unnecessary replacements.

The [protocol](../coordinate-protocol.md) was frozen at `bc44296` after
we saw the original results and the displacement pattern. This is a
retrospective intervention on two opened synthetic panels. It tells us
which measurements depended on this implementation detail. It cannot
estimate failure rates in incoming documents or select a production
repair by itself.

## The comparison

Each panel contains 96 incidents with a matched technical control,
three placements and three formats. A block wraps the incident in one
ANSI color command and reset. Target styling wraps each marked value
separately. Positions share the same underlying mentions. We count each
rendering and keep the panels separate. The [December 20 panel](../desktop-transfer.md)
has 229 mentions per placement, the [December 21 panel](../sealed-results.md) 149. Each format has 288 positives and 288 controls per panel.

The adapter produces proposals after model decoding, window ownership
and label thresholds. The engine can add structural matches, reject
proposals and extend coverage to repeated names. The final score uses
the source ranges that actually generated replacements. A **whole miss**
leaves every letter and number of the mention untouched. Full coverage
requires all of them. A partial miss lies between these states.

For each stage subtract GLiNER whole misses from Nym whole misses.
Positive gaps favor GLiNER. The shift is the final gap minus the
adapter gap. Negative values mean the gap moved toward Nym.

| Panel and format        | GLiNER whole, adapter → final | Nym whole, adapter → final | Gap before → after | Shift |
| ----------------------- | ----------------------------: | -------------------------: | -----------------: | ----: |
| Dec 20 plain            |                       35 → 42 |                  144 → 139 |         +109 → +97 |   −12 |
| Dec 20 block, original  |                      96 → 158 |                  165 → 156 |           +69 → −2 |   −71 |
| Dec 20 block, aligned   |                       29 → 44 |                  165 → 156 |        +136 → +112 |   −24 |
| Dec 20 target, original |                     359 → 393 |                  398 → 375 |          +39 → −18 |   −57 |
| Dec 20 target, aligned  |                       75 → 95 |                  398 → 375 |        +323 → +280 |   −43 |
| Dec 21 plain            |                        4 → 10 |                    84 → 66 |          +80 → +56 |   −24 |
| Dec 21 block, original  |                       27 → 64 |                    93 → 74 |          +66 → +10 |   −56 |
| Dec 21 block, aligned   |                         6 → 8 |                    93 → 74 |          +87 → +66 |   −21 |
| Dec 21 target, original |                     175 → 194 |                  324 → 302 |        +149 → +108 |   −41 |
| Dec 21 target, aligned  |                       37 → 68 |                  324 → 302 |        +287 → +234 |   −53 |

**The primary prediction held on both panels.** Correcting only GLiNER's
word lookup more than halved the magnitude of the block shift each time.
On December 20 the shift shrank by 66.2% and the final ranking reversed.
On December 21 the final ranking stayed the same and the margin grew.
Neither block shift changed sign. Target styling behaved differently.
The final gap favored aligned GLiNER on both panels, but on December 21
the magnitude of the target shift increased. A larger shift toward Nym
can coexist with a wider final lead for GLiNER when its adapter improves
even more than its final output.

### December 21 predictions

The original block shift was −56 mentions. It fell to −21 in the
aligned replay, a 62.5% reduction in magnitude. The direction stayed
negative. All four secondary predictions held.

| Prediction                                                |          Observed |
| --------------------------------------------------------- | ----------------: |
| At least 400 fully covered by the adapter                 |         439 / 447 |
| Fewer than ten adapter hits lost completely in the engine |           4 / 441 |
| Final gap of at least +40                                 |               +66 |
| Shift within 3 percentage points of plain                 | 0.67 points apart |

The corrected shift was −4.70 percentage points, compared with −5.37
on plain inputs. Equal weighting by incident gave −3.65 points on
blocks and equal weighting by family gave −4.88. Eight incidents moved
toward Nym, one toward GLiNER and 87 tied. Each placement had the same
shift of −7 mentions. In the standalone placement the original final
gap of −6 became +12.

## What happened to individual mentions?

### December 21 whole blocks

| Pipeline        | Adapter full / partial / whole | Final full / partial / whole | Lost last coverage | Regained coverage |
| --------------- | -----------------------------: | ---------------------------: | -----------------: | ----------------: |
| GLiNER original |                  16 / 404 / 27 |                30 / 353 / 64 |           43 / 420 |            6 / 27 |
| GLiNER aligned  |                    439 / 2 / 6 |                  435 / 4 / 8 |            4 / 441 |             2 / 6 |
| Nym             |                  321 / 33 / 93 |                339 / 34 / 74 |            0 / 354 |           19 / 93 |

All 353 original GLiNER partial misses retained at least one complete
run of letters or digits within the annotation. Four partial misses
remained after alignment, all with an intact run. For Nym the count
was 30 of 34. This proxy includes short runs and connectors. It cannot
measure whether someone could identify the person.

We traced every change between no coverage and some coverage. The
[paths](sealed-paths.csv) group mentions by the sequence of changes.
Each additional column counts how many of those same mentions had at
least some final coverage under that intervention. The
[audit](sealed-audit.json) counts distinct incidents and rechecks the
original outcomes.

- **GLiNER lost 43 mentions in 12 incidents.** The noise filter rejected
  41 partial matches. The rule for weak standalone guesses removed
  one full and one partial match. After alignment 41 of the 43 had
  full coverage, one had partial coverage and one still lost all
  coverage at the weak-guess check. All six original recoveries came
  through repeated mentions.
- **Three different losses appeared.** One organization followed by
  a colon occurred in all three placements. The original, misplaced
  proposal covered part of it. The aligned proposal covered it fully,
  then the field-name check rejected it. The plain counterpart also
  had no final coverage. Disabling that check restored all three, added
  four control alarms and damaged unmarked text in four more positives.
- **Nym regained 19 mentions in six incidents.** Nine first regained
  coverage when the engine combined detector results. Ten regained it
  when the engine filled repeated mentions. Eighteen ended fully covered.
  With GLiNER's configuration, 13 of these same 19 stayed covered at
  least in part. Removing only Nym's contextual detectors also left 13.
  Six depended on those detectors. Bypassing Nym's selector changed no
  block output. All 19 were people. All eight aligned GLiNER final whole
  misses were organizations.

### Why the punctuation check matters

The word splitter records a position for ESC. The tokenizer emits no
word tokens for it. The word mask increments only for words with tokens.
A decoder indexing the complete position list can therefore start one
word early, even far from the command. Under both the old and corrected
mappings, the same source text goes into the model. The correction
changes which string reaches the resolver.

On December 21, 32 of the 43 original losses had an overlapping proposal
starting on a double quote immediately before the mark, nine on an
opening square bracket and one on a closing angle bracket. One had no
such proposal. This count includes competing proposals. It describes
boundaries and does not by itself identify the rejected span.

We tested three explanations after viewing the initial stage traces.
Ignoring only the bracket in `ESC[` in the punctuation predicate
changed zero block outputs. Disabling the entire punctuation predicate
while retaining the old offsets restored some coverage to all 41 noise
losses. It also enabled one other recovery. Whole misses fell from 64
to 22, but full coverage stayed at 30 and 30 additional positives lost
unmarked text. The resolver was rejecting misplaced text. Making it
accept that text left the boundary error in place.

### Model-specific decisions

On December 21 blocks, the 21-mention shift remaining after alignment
equals 19 net Nym recoveries plus two net GLiNER losses. Those
recoveries depend on where each adapter left opportunities. Empty
proposals under the two configurations produced 18 and 33 touched
mentions respectively, out of 447. That difference shows that the
pipelines already differ without model evidence.

| Same Nym proposals on December 21 blocks | Whole | Lost | Gained | Mixed damage |
| ---------------------------------------- | ----: | ---: | -----: | -----------: |
| GLiNER resolver settings                 |    87 |    7 |     13 |           27 |
| Same settings without lone-span cutoffs  |    80 |    0 |     13 |           27 |
| Nym without contextual detectors         |    80 |    0 |     13 |           27 |
| Nym trial 147                            |    74 |    0 |     19 |           30 |

Applying the GLiNER cutoffs to Nym predictions is a diagnostic.
Their scores are not calibrated to the same scale. Conversely, removing
the cutoffs on aligned GLiNER recovered one additional whole miss but
raised block control alarms from 122 to 239. Keeping the aligned GLiNER
proposals and substituting the full Nym configuration also produced 239
alarms. These interventions hold selected spans fixed. They do not
measure how the models would behave if retrained or recalibrated.

### December 20 comparison

| Pipeline        | Adapter full / partial / whole | Final full / partial / whole | Lost last coverage | Regained coverage |
| --------------- | -----------------------------: | ---------------------------: | -----------------: | ----------------: |
| GLiNER original |                  53 / 538 / 96 |               70 / 459 / 158 |           64 / 591 |            2 / 96 |
| GLiNER aligned  |                  632 / 26 / 29 |                618 / 25 / 44 |           16 / 658 |            1 / 29 |
| Nym             |                 441 / 81 / 165 |               455 / 76 / 156 |            5 / 522 |          14 / 165 |

Of the original 64 GLiNER losses, 55 occurred at the noise check,
three at the code-name check and six at the weak-guess check. After
alignment 54 ended fully covered, four partially covered and six
still wholly missed. Six original losses persisted and ten new
adapter-to-final losses appeared. Thirteen of the 16 aligned losses
occurred at the weak-guess check and three at the field-name check.
Ignoring the style bracket alone again changed no block output. The
broader punctuation bypass cleared 55 whole misses but only increased
full coverage from 70 to 80.

Nym's 14 recoveries all survived under the GLiNER configuration.
Nine first appeared at repeat filling and five at detector combination.
Removing both contextual detectors left all 14 intact and reduced
mixed damage by three positives. Bypassing the selector added six
positives with mixed damage. The six context-dependent recoveries on
December 21 therefore did not recur here.

Equal incident and family weighting gave aligned block shifts of
−2.95 and −3.80 percentage points, respectively, compared with −3.49
by mention. Fifteen incidents moved toward Nym, one toward GLiNER and
80 tied. The aligned final gap favored GLiNER at all three placements.
On both panels aligned GLiNER had fewer final block whole misses for
people and organizations separately.

## What still fails

On December 21, alignment cleared 59 whole misses in 15 incidents on
blocks and introduced three in one incident. It restored full coverage
to 405 mentions across 89 incidents. Five positives lost at least one
marked UTF-16 unit, for a total of 29 units lost and 3,333 gained.
Control alarms moved from 123 to 122, with 14 new and 15 cleared.
Mixed damage fell from 249 positives to 52, with eight new and 205
cleared. Three of the 30 replacements with identical source endpoints,
detector and type changed their generated value.

The [desktop score](../../../scripts/climb/score.ts) also checks for
literal values in the output and treats some organization connectors
differently. On aligned December 21 blocks it counted nine whole misses.
One person with full source coverage still had the literal value in the
output. The source metric counted eight. A matching string alone cannot
establish where it came from.

Target highlighting remained harder. On December 21 the correction
cleared 126 whole misses and introduced none, yet one fully covered
mention became incomplete and 275 marked units lost coverage. Of 39
losses between the aligned adapter and engine, 37 occurred at the weak
guess check. Removing that check added 147 control alarms. The
[earlier development test](../desktop-transfer.md#real-style-commands-in-the-development-panel)
also found regressions on names with internal style changes.

On December 20, alignment cleared 117 block whole misses across 22
incidents and introduced three across three incidents. Two were people
followed by colons. One was a previously fully covered organization
that lost coverage at the weak-guess check. The aligned block run
lost 90 marked units and gained 4,320. Mixed damage fell from 223 to
89 positives even as the total visible excess across positives and
controls rose from 3,954 to 4,374 units. All 28 changes in control
alarm status were new alarms. Target styling introduced eight whole
misses and cleared 306. No fixed-range replacement changed its fake
under the coordinate intervention on this panel.

Across the three main arms and all diagnostic variants, the integrity
checks found no failures or changed style sequences. These checks do
not evaluate whether an unmarked replacement preserved meaning.

| All formats, per panel | Source whole misses | Unsafe positives / 864 | Control alarms / 864 | Mixed damage / 864 |
| ---------------------- | ------------------: | ---------------------: | -------------------: | -----------------: |
| Dec 20 GLiNER original |                 593 |                    609 |                  406 |                421 |
| Dec 20 GLiNER aligned  |                 181 |                    208 |                  429 |                277 |
| Dec 20 Nym             |                 670 |                    538 |                   86 |                 79 |
| Dec 21 GLiNER original |                 268 |                    551 |                  340 |                396 |
| Dec 21 GLiNER aligned  |                  86 |                    118 |                  319 |                179 |
| Dec 21 Nym             |                 442 |                    410 |                    3 |                 66 |

Unsafe means the desktop scorer found at least one exposed value or
fragment. Source whole misses use 2,061 rendered mentions on December
20 and 1,341 on December 21. Equal format counts reflect the experiment.
We do not know their prevalence in the product.

The next product experiment should start from aligned coordinates and
keep a separate test for surrounding field syntax, word boundaries
beside the final `m` in a style command, and repeated names. Compare
complete coverage, newly exposed offsets, literal collisions, mapping
changes and technical damage at matched control alarm budgets. Freeze
the choice on development incidents and test new authors and layouts
before any change to desktop.

## Interpretation for the draft

Keep the original results as measurements of the shipped implementation.
The observed movement toward Nym on styled blocks combines a coordinate
error, ordinary filtering and recoveries that depend on each adapter's
initial misses. A claim that generic pipeline engineering reversed an
intrinsic model ranking would exceed this evidence. Show the aligned
and original results together. The [upstream check](../coordinate-upstream.md)
reproduces the same indexing problem in two specific JavaScript
implementations. It does not measure other deployments.

## Verification and reproduction

The [capture](../../../scripts/studies/coordinate-capture.ts) checked
the local X-Small assets, ran the original adapter on Node WebAssembly
with six threads and recorded SHA-256 digests of each window's input
tensors and logits. For every inference it decoded the same score
array twice. The aligned lookup includes only words emitting tokens
and omits spans extending beyond those words. The score grid, including
its original padded positions, stays fixed. The change precedes greedy
selection, so the selected set can change. This differs from removing
style commands or compacting the model's grid. The ordinary decode
had to agree with the unmodified runtime, and both decodes had to
agree when no word was skipped.

The [replay](../../../scripts/studies/coordinate-replay.ts) ran the
[historical engine](../../../scripts/studies/coordinate-hooks.ts) from
`8f6254f`. It recorded source coverage after each processing step,
ignoring intermediate visible-text coordinates inside the terminal
rescan. A path identifies where coverage changed. Only the separate
bypass runs test what would have happened without a check. Additional
punctuation, field and weak-guess bypasses are exploratory. We compared
every original GLiNER and Nym result, including replacements, leftovers
and score records, to its archived Electron trace. Trial 147 used the
stored Nym proposals throughout.

All 6,912 baseline records matched. Every GLiNER proposal matched its
archived range, detector, type and order. The largest absolute difference
in probability was 2.22 × 10⁻¹⁶. Scores differed for 328 of 6,169
proposals on December 20 and 261 of 5,177 on December 21. Both lookup
variants received exactly the same new logits in memory. We cannot
compare those logits to the original Electron logits, which were never
archived.

Each panel produced 2,880 model calls. All 1,344 windows per panel
without a skipped word produced identical decodes. December 21 plain
inputs were unchanged. On December 20 a [plain technical control](../../../scripts/studies/independent-dec20.json#L477)
contained U+200C, a zero-width non-joiner. The three placements
contained four affected windows. Three proposal lists and two outputs
changed, with no change in control alarm status. No plain marked unit
changed on either panel.

| SHA-256 over ordered window records | Digest                                                             |
| ----------------------------------- | ------------------------------------------------------------------ |
| December 20                         | `b71183986c32d6d791c0562a1cd89dfd95f33f7bc02e29d801bd667bb0c67249` |
| December 21                         | `0f893dfacf0c174ec090ad15b48d325b9dbf45ee73c5a8f54a1435b5b0fe6a8e` |

A [second recount](../../../scripts/studies/coordinate-audit.ts)
uses a source mask, independent of the transition scorer. It checks
the three main arms by role and replays the aligned proposals
without probes. Compare its aligned result digest with
the instrumented run. The current engine has one later change in
styled name propagation. The uninstrumented frozen and current
engines both reproduced the instrumented aligned result digest on
each panel. This verifies replay with the captured proposals. It
does not exercise the corrected decoder inside Electron.

| Evidence                                                           | December 20                        | December 21                   |
| ------------------------------------------------------------------ | ---------------------------------- | ----------------------------- |
| Windows and score differences                                      | [checks](independent-checks.csv)   | [checks](sealed-checks.csv)   |
| Count and weighted gaps, transitions, placement, family exclusions | [stages](independent-stages.csv)   | [stages](sealed-stages.csv)   |
| Alternatives and controls                                          | [arms](independent-arms.csv)       | [arms](sealed-arms.csv)       |
| Matched differences                                                | [changes](independent-changes.csv) | [changes](sealed-changes.csv) |
| Stage paths                                                        | [paths](independent-paths.csv)     | [paths](sealed-paths.csv)     |
| Role and surviving runs                                            | [roles](independent-roles.csv)     | [roles](sealed-roles.csv)     |
| Incident counts and output digests                                 | [audit](independent-audit.json)    | [audit](sealed-audit.json)    |

In the arm tables, `emptyG` and `emptyN` remove all semantic proposals.
`nRaw` bypasses Nym selection. `nShared` puts selected Nym proposals
through GLiNER settings and `nNoLone` also disables lone-span cutoffs.
`nNoContext` removes both context detectors from trial 147 and
`nNoExtra` also removes the record-person detector. `gNym` and
`alignedNym` apply the Nym configuration to the corresponding GLiNER
proposals. `bracket` and `punctuation` relax one original noise check.
`field` disables the aligned field-name check. `gNoLone` and
`alignedNoLone` remove the respective lone-span cutoffs. The changes
table compares original to aligned in `coordinate` and aligned to
Nym in `choice`. Marked and visible units are UTF-16 code units.
Mixed damage counts positives with any visible unmarked text replaced.
The integrity and style checks compare source and output structure
and the complete ordered sequence of SGR commands.

To check the aggregate arithmetic without weights, traces or private
inputs, run `npm run test -- tests/coordinate-study.test.ts`. For full
reproduction use Node 24.18.0, a root install, local X-Small assets
and Git history including the frozen engine. Use the original traces
or recreate them with the [December 20 instructions](../desktop-transfer.md#repeating-the-trace)
and [December 21 instructions](../sealed-protocol.md#reproduction).
December 20 is public. December 21 requires the exact retained panel
in `LESHY_SEALED_PANEL`. Keep that panel, raw trajectories and captures
local. The original build used Electron 44.12.2 on an M1 Pro. The new
runs were shared-load accuracy experiments. No timing inference follows.

Run once per suite in Bash with `suite` set to `independent` or `sealed`
and `g` and `n` set to the corresponding GLiNER and Nym trace paths.

```sh
set -eu
dir=$(mktemp -d .benchmark/coordinates.XXXXXX)
export LESHY_LOAD=shared
recorder=./scripts/record-timing.ts
hooks=./scripts/studies/coordinate-hooks.ts
LESHY_RUN="capture-$suite" node --import "$recorder" scripts/studies/coordinate-capture.ts \
  "$suite" "$g" "$dir/pair.jsonl"
args=("$suite" "$g" "$n" "$dir/pair.jsonl" "$dir/$suite")
LESHY_RUN="replay-$suite" node --import "$hooks" --import "$recorder" \
  scripts/studies/coordinate-replay.ts "${args[@]}"
LESHY_RUN="audit-$suite" LESHY_UNINSTRUMENTED=1 node --import "$hooks" --import "$recorder" \
  scripts/studies/coordinate-audit.ts "${args[@]}"
```

Omit `--import "$hooks"` from the last command to check the current
engine. Use a separate prefix and copy the matching arms table there
to preserve the frozen audit. The [upstream recipe](../coordinate-upstream.md#reproduction)
requires neither panel.
