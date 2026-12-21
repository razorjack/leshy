# December 21 desktop replication protocol

Freeze point is the commit adding this document. Only the supplied
[manifest](blind-manifest.txt) was available at design time. Keep the
December 20 panel for development. No engine, policy, salt, prompt,
label, sample or endpoint changes after opening. This study does not
choose a new default or estimate performance on users' documents.

## Material and checks

Verify the SHA-256 of the original bytes before parsing, then the family
and role totals, annotation validity, distinct documents and round trips
through the renderer. Keep the supplied order and all 96 pairs. Use the
existing renderer with three positions and three styles on both sides.
Inspect the first pair in each family for annotation errors before model
runs. Report questionable labels verbatim by opaque ID and retain them.
Stop on structural failures. Never substitute a new file without
documenting the deviation.

Use the December 20 trace build from `8f6254f` with these
[assets](sealed-assets.sha256), the repository default salt, six WASM
threads, Node 24.18.0 and Electron 44.12.2 on the M1 Pro. Compare
shipping GLiNER X-Small and cached Nym Small trial 147. Each pass gets
a fresh profile and warmup. Keep all 1,728 requests in order per pass.
Match every result digest, range and score against a separate pass
without tracing and again in a local replay. Reject fallback, missing
or invalid results and mismatched replays. Allow one identical rerun
for a logged transient failure. Reserve two hours of run time for this
grid. Keep partial results as diagnostics if it cannot be verified.

## Primary comparison

Use only whole-block styled positives across all three positions. There
are 447 rendered mentions if the manifest holds. Marking the whole block
reveals no individual name boundaries. For each adapter list, post-policy
list and final replacement list, take all source ranges regardless of
predicted type. A whole miss covers no Unicode letter or number in the
mark, including organization connectors. Full coverage covers every
such scalar. Check copied characters against replayed exports. Do not
mix this with the desktop scorer, which treats connectors and output
collisions differently.

Compute Nym minus GLiNER whole misses divided by marks at each stage.
The primary prediction is that the final gap minus the adapter gap is
negative. Zero or positive fails the directional prediction. A switch
from GLiNER to Nym requires strictly positive adapter and strictly
negative final gaps. A tie is a tie. Describe this fixed panel only.
One authoring run with twelve opaque family quotas provides no basis
for a population interval. Show the sign of each incident's change,
equal-incident and equal-family means and every single-family omission.
Check the historical mix of both styles as secondary, then plain, all
presentations and separate placements. Do not select a winning mix.

For a separate product comparison report the existing desktop score,
including partial, whole, unsafe, clean and mixed damage counts and
paired changes. For the source score cross-tabulate all nine transitions
between covered, partial and whole. In each direction count a covered
mention becoming whole with a different previously unsafe mention in
the same document. Report affected incidents out of 96, opportunities
and events. If no such transitions were possible the flag was untested.

## Single additions

Before replay hash the edit plans. In all three block placements and
plain standalone, append a score-one exact typed proposal for each
missing gold span after policy. Use GLiNER as primary. Include unchanged
runs. The primary stratum partially overlaps existing proposals and
adds letter or number coverage. Count incidents with a lost letter or
number on another mark over incidents with eligible edits. Report
opportunities, edited rows, remote losses across lines and restoration.
Disjoint additions, other strata, empty semantic baselines and Nym
are separate diagnostics. A union of raw ranges must never lose or
extend outside gold on addition. Undo each edit and check equality.
Repeat any losses and inspect their exact offsets. Zero eligible cases
cannot establish a null result. Clean controls do not certify technical
fields in the positives, so study deletions separately.

## Reproduction

Use the [desktop build instructions](desktop-choice.md#reproducing-the-paired-runs)
and the [timing protocol](timing.md). Check the asset hashes in the
study's desktop dist directory. Set `LESHY_SEALED_PANEL` to the verified
file and `dir` to a new local output directory. Classify load accurately.

```sh
set -eu
unset ELECTRON_RUN_AS_NODE
export LESHY_LOAD=shared
study=transfer-trace
for model in gliner nym-cache gliner-trace nym-trace; do
  LESHY_RUN="sealed-$model" node --import ./scripts/record-timing.ts \
    e2e/desktop-choice.ts "$study" "$model" sealed "$dir/$model.json"
done
LESHY_RUN=sealed-replay node --import ./scripts/record-timing.ts \
  scripts/studies/sealed-replay.ts sealed "$dir/report" \
  "$dir/gliner.json" "$dir/gliner-trace.json" "$dir/nym-cache.json" "$dir/nym-trace.json"
```

The stages table uses G and N for the two systems and A, P and F for
adapter, policy and final. The adapter and final gaps are counts.
Change and weighted columns use percentage points. Matrix rows start
with GLiNER. C, P and W denote covered, partial and whole. Keep the
unaggregated ledgers local. Report deviations with the results.
