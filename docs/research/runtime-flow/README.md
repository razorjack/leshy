# Which runtime differences reach the exported text?

On the M1 Pro, six of ten adapters produced identical scrubbed text in
native and WebAssembly inference on all 540 documents, even though their
logits differed on every document. All four adapters that changed exports
were also the four implicated in our [earlier diagnostic](../edition2/README.md).
Here the comparison is **between runtimes on one Mac**. That is a
different intervention from changing CPU architecture.

The [plan](../runtime-protocol.md) at `d8c1562` fixed the comparison.
We used the remaining 540 public Edition 1 documents, 378 with 729
mentions and 162 clean. They reuse templates and have known historical
scores. All ten models use their Edition 1 adapter and floor, then the
current engine at `4deccdd` with its default configuration. This does
not reproduce the Edition 2 desktop policy or the app's model-specific
preprocessing. Privacy Filter requires an external weight file that
this runtime wrapper cannot load.

## Paired observations

Each cell counts documents out of 540. The [full table](summary.csv)
includes raw score changes, clean controls, paired mention states and
hashes. Each runtime received identical input tensors for a given
model and document. A fresh session in reverse order reproduced every
record, including the logits. No input failed.

| Adapter          | Logits differ | Accepted typed ranges differ | Final typed ranges differ | Export differs | Changed clean exports |
| ---------------- | ------------: | ---------------------------: | ------------------------: | -------------: | --------------------: |
| GLiNER X-Small   |           540 |                           80 |                        15 |             15 |                     5 |
| GLiNER Multi PII |           540 |                          206 |                        63 |             63 |                    12 |
| Multilang        |           479 |                          149 |                        36 |             36 |                     6 |
| Baltic           |           540 |                           24 |                        12 |             12 |                     7 |
| Nym Small        |           540 |                            0 |                         0 |              0 |                     0 |
| Nym Base         |           540 |                            0 |                         0 |              0 |                     0 |
| Newmean Nano     |           540 |                            0 |                         0 |              0 |                     0 |
| Newmean Small    |           540 |                            0 |                         0 |              0 |                     0 |
| Newmean Medium   |           540 |                            0 |                         0 |              0 |                     0 |
| Newmean Large    |           540 |                            0 |                         0 |              0 |                     0 |

Neither runtime is a reference for correctness. Reading native to
WebAssembly, GLiNER X-Small fully covered one previously partial
mention and made one fully covered mention partial. Three more partial
masks changed. Its total number of fully covered mentions did not move.
GLiNER Multi PII introduced six clean alarms and cleared six, leaving
the same alarm count on different documents. It also took 13 mentions
from full to whole miss, and 34 in the opposite direction.

The exported text can change even when no annotated source position
changes. This happened on five positive GLiNER X-Small documents,
two GLiNER Multi PII documents, six Multilang documents and four
Baltic documents. On clean inputs, a change from one unwanted
replacement to another can leave the binary alarm unchanged.

For each of 729 mentions we checked the full UTF-16 mask from the
adapter and the final replacements. A change to a proposal's type or
its extent outside the mention need not change that local mask.

| Adapter          | Only proposal coverage changed | Both changed | Only final coverage changed | Neither |
| ---------------- | -----------------------------: | -----------: | --------------------------: | ------: |
| GLiNER X-Small   |                             15 |            3 |                           2 |     709 |
| GLiNER Multi PII |                             94 |           45 |                          11 |     579 |
| Multilang        |                             53 |           21 |                           6 |     649 |
| Baltic           |                              6 |            1 |                           0 |     722 |

The other six adapters had 729 unchanged pairs each. In the CSV,
`CC` through `WW` are native then WebAssembly, with full (C), partial
(P) and whole miss (W). Lost and gained are counts of UTF-16 positions.
The `scores` digest compares ordered score arrays and can change with
the proposal list itself. The range digests include order and type.

## Two mechanisms, tested after seeing the results

We recaptured each document with a changed export and verified its
original hashes. Indices below are zero-based in the filtered 540.
These are conditional diagnostics. Counts across adapters may involve
the same example.

**A second score threshold can change the export after decoding.**
In both directions we replaced scores on matching proposals, keyed by
start, end, type and detector, keeping unmatched proposals in place.
The [export swaps](outputs.csv) reproduced the other runtime's output
in four GLiNER Multi PII controls. The other swaps left exports alone.
Three of the four had identical ordered proposal keys. All four use
translations of the same configuration template.

In each case changing just the first score reproduced the other
export in both directions. Setting that score just below the configured
threshold for a lone guess kept the control intact. At the threshold
the label changed. The [boundary probes](threshold.csv) used 0.4 for
addresses and 0.5 for organizations, independently of the 0.15 adapter
floor. See [dropWeakGuesses](../../../src/core/detect/semanticNoise.ts).
This experiment explains four flips, not the numerical origin of the
different scores.

**A boundary error on one occurrence can change a second occurrence.**
For mentions whose proposal mask was unchanged but final mask differed,
we swapped all proposals overlapping the mention separately from
those disjoint from it. We sorted both hybrids by start and end and
checked that this ordering alone preserved the original masks.
The [mention swaps](labels.csv) give N or W when the new mask matches
the native or WebAssembly mask. In `localNW`, native supplies the
overlapping proposals and WebAssembly the rest. In `scoreNW`, native
supplies the ranges and WebAssembly supplies matching scores.

- For 13 mentions the result followed the overlapping predictions in
  both directions. Equal proposal coverage had hidden differences in
  their boundaries or types.
- For four it followed the disjoint predictions in both directions.
  We then withheld settled evidence overlapping the other occurrence
  only at repeat discovery. All four differences disappeared in the
  [intervention](repeat.csv). The instrument restored the original
  full result after each trial.
- Both mentions of one further name (index 165) followed WebAssembly
  in either hybrid. Blocking the other occurrence did not eliminate
  the difference between the original streams. Each WebAssembly
  occurrence was sufficient here.

For example, at index 105 the native GLiNER Multi PII proposals included
the speaker separator ` >` after both names. WebAssembly omitted it
on the first name only. The second proposal still covered the entire
name and separator in both streams, but only WebAssembly covered the
second name in the export. Removing the first occurrence as a repeat
source eliminated that advantage. At index 145 neither Multilang
adapter proposed anything over the second name. Its final coverage
still changed by five characters. These observations motivate checking
per-mention outcomes alongside numerical tolerances and aggregate scores.

## Reproduction

Use the verified local Edition 1 weights, Node 24.18.0, native and web
ONNX Runtime 1.27.0, macOS arm64, one thread per session. This was an
accuracy experiment on a shared machine. No throughput inference or
GPU comparison follows. Keep the per-input traces local.

```sh
dir=$(mktemp -d .benchmark/flow.XXXXXX)
for id in gliner-x-small gliner-multi-pii baltic multilang pii-nano pii-small pii-medium pii-large nym-small nym; do
  node scripts/edition2/runtime-flow.ts "$id" "$dir"
done
node scripts/edition2/runtime-summary.ts "$dir" "$dir/summary.csv"
for id in gliner-x-small gliner-multi-pii baltic multilang; do
  node scripts/edition2/runtime-flow.ts "$id" "$dir" changed
done
for mode in outputs labels; do
  node scripts/edition2/runtime-swap.ts "$dir" "$mode" > "$dir/$mode.csv"
done
for mode in repeat threshold; do
  node scripts/edition2/runtime-paths.ts "$dir" "$mode" > "$dir/$mode.csv"
done
for report in summary labels outputs threshold repeat; do
  cmp "$dir/$report.csv" "docs/research/runtime-flow/$report.csv"
done
```

The focused interventions use the observed models and indices. A new
machine can have different affected documents. Recompute the summary
and identify changed cases before attempting those specific checks.
