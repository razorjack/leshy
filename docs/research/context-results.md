# The line can contain evidence the full document loses

Keep GLiNER X-Small as the desktop default. The new Nym Small
organization reading helped with completely missed companies, but it
also changed three clean controls. That fails the [frozen criterion](context-freeze.md).
The candidate remains in a study worker. The [panels](context-protocol.md)
measure two specific failure modes. They cannot establish a deployment
error rate or replace a new independent test.

## Where the misses appear

Each panel contains 256 marked sentences and 256 controls, each in 19
presentations. The presentations share 16 people and 16 companies.
We used the same desktop configuration as the [December 21 comparison](sealed-protocol.md).
The [stage replay](context-stages.csv) measures whether a proposal overlaps
any letter or number in the annotation and whether the corresponding
text survives in the final output. It includes every marked input, even
if the result failed a separate integrity check.

| Panel    | Worker              | Whole misses at adapter | After model policy | After replacement |
| -------- | ------------------- | ----------------------: | -----------------: | ----------------: |
| Pilot    | GLiNER X-Small      |                       0 |                  0 |                 3 |
| Pilot    | Nym Small trial 147 |                     195 |                195 |               195 |
| Transfer | GLiNER X-Small      |                       0 |                  0 |                10 |
| Transfer | Nym Small trial 147 |                     414 |                414 |               414 |

GLiNER proposed some coverage on every marked sentence, including
the ones the resolver eventually left untouched. Its broad proposals
came with frequent alarms on these controls. Across 4,864 controls per
panel, GLiNER changed 4,077 on pilot and 2,878 on transfer. Nym
changed 360 and 67. These controls deliberately put title-case
technical terms in sentences that resemble reports about people and
companies. The ranking depends on the cost assigned to each error.

The [product comparison](context-paired.csv) excludes an input if
either result was invalid. Each Nym variant replaced three entire
standalone sentences on each panel. Those sentences ended in legal
company forms. GLiNER replaced one entire pilot input and had no
invalid transfer outputs. We revised the reporting protocol after
seeing pilot failures. The changes from Nym trial 147 to GLiNER
include 413 recovered and nine new whole misses on transfer, with
2,813 new and two cleared control alarms. Aggregate differences hide
both directions of change.

## Matched wording and position

Within each panel, we compared 2,304 pairs of marked inputs and the
same number of paired controls after substituting a repeated log key.
We also compared 1,536 early and late pairs of each kind. Both changes
preserve input length, GLiNER word count and encoded token count, and
Nym token count. The key swap preserves the start position. The
placement change keeps the two nearest lines on either side fixed.
These comparisons do not separate attention, position encoding and
window ownership. The repeated key also changes local text.

| Trial 147                        | New whole | Recovered whole | Newly unsafe | Newly safe | New alarms | Cleared alarms |
| -------------------------------- | --------: | --------------: | -----------: | ---------: | ---------: | -------------: |
| Pilot, neutral to related key    |        18 |              62 |           25 |        113 |         34 |              3 |
| Transfer, neutral to related key |         5 |             168 |           30 |        251 |         19 |              2 |
| Pilot, early to late             |        11 |              13 |           14 |         55 |         20 |              0 |
| Transfer, early to late          |        12 |              31 |           17 |         44 |          3 |              2 |

On transfer, the 168 recoveries from changing a key span 16 marked
values and nine role-specific layouts. The five new misses span two
values and four layouts. The paired file also includes each length,
the individual positions and all workers. The embedding comparison
uses a standalone reference 18 times. Cross-presentation position
deltas compare only the marked value. A mixed change means that some
visible text outside the annotation was newly affected or restored
at the document level.

## What was the token classifier doing?

For all 195 pilot and 414 transfer whole misses, none of the aligned
letter-bearing tokens had a winning given-name, surname or company
label. At the token with the highest combined probability for these
labels, the outside label always won. Even that combined probability
was below 0.001 for 50 and 73 misses. This [token evidence](context-evidence.csv)
comes from the native backend. Adapter scores differed numerically from
Electron on 5,033 pilot and 4,518 transfer inputs. All adapter boundaries,
types, detectors and final records agreed. We did not capture Electron
logits, so the token probabilities are specific to the native replay.

For 162 pilot and 191 transfer misses the adapter found the exact
boundaries with the sentence alone, including 158 and 162 with the
expected type. This comparison uses the standalone version of each
sentence, even if the bounded line reader would skip it. All 101
transfer person misses had a correctly typed standalone prediction.
Those cases came from four names in 14 name and frame combinations.
The [person audit](context-person.csv) found 49 below the 0.8 cutoff.
The other 52 came from two names, scored below the unconditional 0.98
cutoff and lacked both known given-name and overlapping person support.
The existing person reading resolved 59 partial person misses on
transfer and no whole person miss. This diagnosis followed the
evaluation. We did not change thresholds using these examples.

## Testing the extra organization reading

The [development screen](context-grid.csv) covers 23,200 inputs in
seven suites. Each of two screens crossed four local cutoffs, seven
minimum full-document probability masses, two overlap choices and
three type choices. The first added predictions directly to trial 147.
The second retained the earlier person reading and required two prose
words elsewhere on the source line. These two changes were made together.
51 and 53 of the 168 settings respectively passed the numerical checks
against trial 147. The two reference rows per screen are excluded
from those counts. The checks reject errors, new invalid results, new
whole or unsafe outcomes, lost marked units, new alarms and new visible
damage. Mapping checks apply separately to the selected candidate.

We chose a disjoint organization reading with local score at least
0.95 and no full-document cutoff. Against the person reading this
recovered 60 pilot and 22 incident whole misses, with no change on
five other suites. Only 76 additional documents became safe. The
[worker summaries](context-chosen.csv) compare with trial 147. The
[paired audit](context-audit.csv) also compares directly with the
person reading and replays changed outputs with a second salt.

| Panel                  | Trial 147 whole | Person reading | Plus organization reading | Newly safe vs person reading | New alarms vs person reading |
| ---------------------- | --------------: | -------------: | ------------------------: | ---------------------------: | ---------------------------: |
| Pilot                  |             195 |            195 |                       135 |                           60 |                            0 |
| Transfer               |             414 |            413 |                       372 |                           41 |                            3 |
| December 20 regression |             670 |            651 |                       646 |                            2 |                            0 |
| December 21 regression |             442 |            396 |                       351 |                           20 |                            0 |

The 41 extra transfer recoveries span nine company and layout
combinations, four companies and four layouts. The three alarms
all affected `Output Channel` in one frame, damaging 42 previously
untouched UTF-16 units. The positive and control counts reuse the same
sentences in several contexts. No previously covered marked position
was lost. Against the person reading, no unchanged range changed its
pseudonym at either salt in the audited outputs. Against trial 147
the December 20 panel still has the two [earlier mapping changes](desktop-transfer.md#unchanged-boundaries-can-still-produce-different-pseudonyms).
The alternate salt check covers documents changed at the default salt.

The two earlier panels are open regression data. On all renderings,
GLiNER had 596 and 268 whole misses respectively. None of the Nym
variants closed that gap. The next question is whether the same
sentence can safely support a second reading when the decisive
information lives on a different line. See the [cue protocol](context-cues.md).

## Reproduction

Use the source at `a097cba` for the original engine and study scripts.
The later change to linked name ownership affects the mapping audit.
Use Node 24.18.0, the [verified trace build](sealed-protocol.md#reproduction)
in `.benchmark/transfer-trace`, and the [timing protocol](timing.md).
Copy that desktop directory into a fresh `.benchmark/context-worker`
directory and run `node scripts/studies/nym-build.ts context-worker`.
The supplementary worker from `2d74d42` has SHA-256
`93888feb4c00f9a34a1197722d53d2d2b0d8d841fa094e295e1d28cbeac4b39d`.
Use a fresh destination directory. Each desktop pass warms one worker
in a fresh Electron profile and preserves corpus order. All measurements
are for accuracy under shared load.

```sh
set -eu
unset ELECTRON_RUN_AS_NODE
export LESHY_LOAD=shared
dir=$(mktemp -d .benchmark/contexts.XXXXXX)
node scripts/studies/context-check.ts
for phase in pilot transfer; do
  suite=context-$phase
  for model in gliner gliner-trace nym-cache nym-trace nym-line nym-context; do
    study=transfer-trace
    if [ "$model" = nym-context ]; then study=context-worker; fi
    LESHY_RUN="$suite-$model" node --import ./scripts/record-timing.ts \
      e2e/desktop-choice.ts "$study" "$model" "$suite" "$dir/$phase-$model.json"
  done
  p=$dir/$phase
  node scripts/studies/context-report.ts paired "$p-nym-cache.json" \
    "$p-gliner-trace.json" "$p-nym-cache.json" "$p-nym-line.json" "$p-nym-context.json"
  node scripts/studies/context-report.ts paired "$p-nym-line.json" "$p-nym-context.json"
  node scripts/studies/context-report.ts stages "$p-nym-cache.json" \
    "$p-gliner-trace.json" "$p-nym-trace.json"
  node scripts/studies/context-person.ts "$p-nym-trace.json" "$p-nym-line.json"
done
```

For the native replay, set `suite` to one of `context-pilot`, `incidents`,
`history`, `printed`, `variable`, `line-edits`, `shift`, `context-transfer`,
`independent` or `sealed`. The last needs the original verified local
panel. Use the first seven only for both grids. Sum the numeric columns
over the seven suites for each setting. The paired file includes the
second paired command only where the reference is `nym-line`, to avoid
duplicating within-worker comparisons.

```sh
p=$dir/$suite
LESHY_RUN="$suite-votes" node --import ./scripts/record-timing.ts \
  scripts/studies/context-logits.ts "$suite" "$p.jsonl"
case "$suite" in
  context-transfer|independent|sealed) ;;
  *)
    node scripts/studies/context-screen.ts "$p.jsonl" "$p-grid" grid
    node scripts/studies/context-screen.ts "$p.jsonl" "$p-prose" grid prose
    ;;
esac
node scripts/studies/context-screen.ts "$p.jsonl" "$p-chosen" org-0.95-0-0 prose
node scripts/studies/context-audit.ts "$p-chosen-native.json" "$p-chosen-org-0.95-0-0.json" \
  "$p-chosen-line.json" "$p-chosen-org-0.95-0-0.json"
case "$suite" in
  context-*) node scripts/studies/context-evidence.ts "$p.jsonl" \
    "$p-chosen-native.json" "$dir/${suite#context-}-nym-trace.json" ;;
esac
```

The first shift ledger stopped at input 2,080. A cache miss could evict
a window used earlier in the current document before the diagnostic
reader collected its votes. We retained the current document's windows
through decoding, repeated the full shift pass and matched the completed
2,079-record prefix. A repeat of the full pilot ledger was byte identical.
The failure concerned the diagnostic reader.
