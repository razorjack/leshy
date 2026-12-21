# Does correcting the word lookup explain the styled-block result?

Freeze before decoding any new scores. Both December panels are open.
The [displacement counts](observations.md#gliner-proposals-often-start-and-end-one-word-early-on-styled-blocks)
motivated this retrospective diagnostic. Retain the original results.

## Intervention

On both panels use the original inputs, labels, tokenizer, six input
tensors, score grid, window boundaries and downstream settings. For each
GLiNER window use the same logits twice. Change only the start and end
lookup before greedy selection to use the words which actually emitted
tokens. Ignore indices without a corresponding word. Do not remove grid
slots or rewrite text. Record tensor and score digests. Check the original
decode against the frozen Electron ranges and final records. Require
parity for attribution to the historical comparison. Report score-only
differences separately. If needed, use the historical core or run a
separate backend comparison with its own baseline. Require identical
decodes when no word was skipped. Keep Nym trial 147 fixed.

## Predictions and checks

Use the [original source score](sealed-protocol.md) on all three
whole-block placements. Measure Nym minus GLiNER whole misses at the
adapter and final stages. The main prediction is that correcting GLiNER
at least halves the absolute size of the signed stage shift on each
panel (original magnitudes 71 and 56 mentions). Report any sign change.
On December 21 also predict at least 400 of 447 fully covered at the
corrected adapter, fewer than ten losses of last coverage, a final
gap of at least +40 and a shift within three percentage points of plain.
Report each test even if the primary prediction fails.

Trace the original 43 GLiNER losses and 19 Nym gains individually.
Count persistence, new losses, complete and partial coverage, clean
alarms, mixed damage, changed mappings, style and integrity failures.
Use plain counterparts and controls on both panels. Target highlighting
is secondary. Keep failures visible. Check empty predictions under both
configurations, bypass Nym selection and remove contextual additions.
Distinguish first observed changes from isolated causal effects.
Check upstream code separately. No production change or speed claim
follows from this diagnostic.
