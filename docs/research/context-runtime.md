# Does suffix sensitivity transfer between inference runtimes?

## Protocol before the WebAssembly comparison

Use the [matched suffixes](matched-context.md) and engine at `c66c238`.
Keep the 1,536 targets in their original order, with all 32 conditions
and the repeated first condition. The native eleven-model comparison
prompted this follow-up. It uses benchmark adapters and calibrated
score floors. Here, run the two [shipping configurations](shipping.md)
with their own thresholds and decoding, once with native ONNX and once
with single-threaded WebAssembly in Node. Do not compare benchmark
floors against shipping thresholds as though only the runtime changed.

Compare each pair of decisions at the same target and suffix. Report the
number of masks that differ, full-to-empty reversals, and correctness
changes in each direction. Also count targets for which the two runtimes
disagree on whether any of the 32 suffixes changes the mask. Report
stability for each runtime on the identical repeat. Exclude that repeat
from the paired rates. Separate decoded masks from replaced masks and
technical targets from identities.

For changes in the final mask, distinguish a changed raw mask from
different scores on identical spans. If the ordered offsets, types and
detectors of every decoded span coincide, transplanting all scores makes
the two inputs to the resolver identical. Count that case separately
from changes in span geometry outside the target or in the labels on
the target. A raw mask can stay constant even if a span boundary changes.

Rows from the same layout, target or suffix share evidence. Report
distinct affected targets, roles and layouts, including null results.
Do not infer prevalence or interactive performance. The workers, browser,
Electron and UI are outside this comparison.
