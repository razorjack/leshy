# How an extra name can expose a different one

On December 21 we found a disjoint addition that removes protection
from another line. The [earlier screen](exact-additions.md) found none.
The new cases deliberately put two names close together and refer to
one of them again. The distinction matters for testing changes to a
resolver, even when the new detector contributes only correct spans.

## From a recorded loss to a smaller example

The [December 20 panel](desktop-transfer.md) supplied the starting
point. On four presentations of each incident we added a missing exact
person or organization prediction after policy. Of 555 GLiNER additions
that partially overlapped previous proposals and added identifying
coverage, one uncovered letters on another line. These edits spanned
84 incidents. The corresponding Nym screen had zero losses in 103
such additions across 48 incidents. Disjoint additions gave zero losses
in 106 GLiNER and 191 Nym edits. Eligibility is model dependent.

In the late, block-styled `merge` incident, adding Judith Nyland
gained seven marked source units but uncovered five in a second
occurrence of Stone Fig. Neither output was safe. The original model
had covered part of Judith, so this intervention overlapped. Reducing
the case revealed a simpler dependency with no overlap at all.

Here is a **different**, frozen follow-up case, `0/0/el/West`. The two
people on call have the short identifier el and the surname West. A
later diagnostic refers to West. The demo adapter proposed only the
first West, at source offsets [19,23). The resolver also covered the
second occurrence. Adding [14,16) for el gave this change under the
default test salt.

```text
Pair on call: el / West
    at notifyReviewer("West")

Pair on call: el / Josefina
    at notifyReviewer("Josefina")

Pair on call: cayla shelley McClure
    at notifyReviewer("West")
```

[Adjacent merging](../../src/core/detect/resolve.ts) joined el and West
across the slash. The longer span replaced West as a source of repeats.
The standalone word in the call no longer had a matching seed. The new
proposal was exact and disjoint from the previous proposal. The output
also lost the separator. An ordinary union of source ranges cannot
produce this change.

## How often the constructed cases exercised this path

Each [panel](../../scripts/studies/adjacent-additions.ts) crosses four
layouts, four first identifiers, twelve second surnames and four
separators. The last mention is on another line. Each intervention
appends a score-one prediction for the first person. We classify
disjointness against **every** existing semantic proposal and check
the last occurrence at fixed source offsets. A previously untouched
last occurrence cannot lose coverage. We keep it in the denominator
of eligible edits and report the protected subset separately.

- On the first panel, `names`, a controlled list containing just the
  second person's name lost the repeat in 93 slash or comma cases.
  The two WASM adapters produced no losses. Only one demo case and
  no GLiNER case with those separators offered a disjoint addition
  and a protected final mention.
- After probing short identifiers, the `handles` panel produced 46
  losses in 350 disjoint slash or comma additions on demo WASM.
  GLiNER had none in 102. We used those results to design the next
  panel. The experimental labels include handles such as ops that
  could also denote teams.
- The [follow-up protocol](adjacent-protocol.md) froze new first
  identifiers, surnames and contexts in `b0ce016`. The primary
  comparison uses Newmean Small in the demo configuration. The
  remaining rows are diagnostic. All three adapters share Leshy's
  resolver. These are not three independent resolver replications.

| Follow-up, slash or comma   | Disjoint edits | Last mention at least partly protected | Lost coverage | Full to whole | Distinct surnames with loss |
| --------------------------- | -------------: | -------------------------------------: | ------------: | ------------: | --------------------------: |
| Demo WASM                   |            220 |                                    202 |            23 |            23 |                           5 |
| GLiNER WASM                 |             89 |                                     85 |             3 |             3 |                           2 |
| Nym native, trial 147       |            149 |                                    133 |            22 |            20 |                           5 |
| Controlled second name only |            384 |                                    384 |           216 |           216 |                          12 |

The [full table](adjacent-results.csv) includes pipe and newline
comparisons. Neither produced a disjoint loss, including 219 at-risk
cases on demo, 101 on GLiNER and 249 on Nym. Separator changes can
change inference. To isolate the resolver we also replayed each
witness on the **same input and predictions**, changing only the
gap test in a disposable copy. Overlap merging remained enabled.
The last mention's baseline coverage was unchanged in every witness.
All the lost positions were recovered. Moving the addition to the
front or changing its score to 0.6 independently preserved every
loss mask in the original engine. Removing the addition restored
the original output digest.

Every disjoint loss in the follow-up covered the target completely,
yet none made the document newly unsafe. The unsafe bit was already
set. Two Nym cases gained more marked units than they lost. These
are interventions on actual predictions. They do not establish that
a deployed model update would emit precisely this additional span.

## Why disabling the merge is insufficient

In a [regression replay](merge-cost.csv) on all 1,728 historical inputs,
both unmodified lab baselines reproduced the full Electron records.
Removing gap merging kept whole misses at 596 for GLiNER and 670 for
Nym. GLiNER introduced one whole miss and recovered another. It made
three positives newly unsafe and resolved one. Nym made one newly
unsafe and resolved none. The workers respectively lost 38 and 25
marked UTF-16 units. Nym also damaged 11 fewer mixed documents.

A future experiment could preserve pre-merge evidence for distinct
references while retaining the combined replacement. Check homonyms,
split names, mapping changes and the cost of linking known technical
words to real identities before adopting it.

## Repeat evidence can come from an unchanged line

We repeated the [technical-label study](observations.md#correcting-one-technical-prediction-can-expose-a-name-on-another-line)
with its original ordered WASM predictions and the current resolver.
The [instrumented copy](../../scripts/studies/seed-factor.ts) with no
intervention reproduced every eligible baseline detection. We then
excluded spans contained in the technical region only from the input
to `findRepeats`. All original detector outputs remained available
for local resolution. Separately, we fixed the local mask after
resolution to either the baseline selection or no selection. That
last step checks source ranges by construction. It cannot measure
changes to generated names.

On 1,768 eligible GLiNER cases with a joined reference, withholding
the technical line as repeat evidence uncovered the entire reference
in 505 documents. All 505 retained the same local mask. In 44 of
those cases the technical line had no replacements to begin with.
For example, in `1/event/note/compact/adjacent/first` removing the
second line from the repeat inputs left GracePeriod exposed.

```text
handoff pending (GracePeriod)
[10:24] Grace Period: 25 ms
```

Both original predictions were organizations. The event label stayed
visible in both outputs. A reviewer looking only at final replacements
would not see its upstream role. The demo had 393 joined-reference
losses on 609 eligible documents, including 11 with no local mask.
Rotated controls lost no coverage on either backend.

[The counts](repeat-seeds.csv) distinguish withholding all local
repeat evidence from deleting one model proposal or deleting all
contained proposals. Those operations act at different stages.
For example, deleting all contained predictions on the same GLiNER
joined cases caused 393 losses. Other evidence may survive model
deletion. No claim follows about how often these artificial labels
really denote different people.

## Reproduction

Use Node 24.18.0, local benchmark weights and the [timing protocol](timing.md).
Run from the root with a fresh ignored directory. Record the machine
load as appropriate. These runs used shared conditions for accuracy.
No speed claims follow. Each JSON holds synthetic witness predictions.
The audit verifies the corpus hash, replays losses and compares their
source positions with the merge disabled. The two score and order
columns count identical loss masks. The survive column counts losses
that persist when the merge is disabled.

```sh
set -eu
dir=$(mktemp -d .benchmark/adjacency-XXXXXX)
for panel in names handles fresh; do
  for backend in injected wasm demo-wasm nym-native; do
    if [ "$backend" = nym-native ] && [ "$panel" != fresh ]; then continue; fi
    node scripts/studies/adjacent-additions.ts "$backend" "$panel" > "$dir/$panel-$backend.json"
  done
done
node scripts/studies/adjacent-audit.ts "$dir"/*.json
node scripts/studies/seed-factor.ts
```

For the seed study an optional argument selects an existing directory
of 160-row `remote-BACKEND-START.json` batches. Both paths check the
historical corpus and prediction hashes. The merge diagnostic uses
the [December 20 trace files](desktop-transfer.md#repeating-the-trace)
in GLiNER and Nym order as arguments to
[merge-cost.ts](../../scripts/studies/merge-cost.ts). To repeat the
initial addition screen use the [sealed replay command](sealed-protocol.md#reproduction)
with suite `independent` and the four December 20 files.
