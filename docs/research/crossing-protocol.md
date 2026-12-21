# Crossing replacements in styled text

Use the engine at `0740c6e`. Start with the four development suites
in the [boundary study](boundaries/README.md) and a new synthetic
[reset series](../../scripts/studies/crossing-cases.ts). Keep the
other 13 suites and both [name panels](extension/README.md) for
regression screening after freezing the policies. All these cases are
development or regression evidence. A release recommendation would
require fresh independent authorship.

## Mechanism

Measure partial person mentions where the aligned decoder predicts
the exact name. Distinguish an original semantic prediction that
already crosses the left boundary from a crossing that only appears
after resolution. Check the original and aligned offsets against the
same word indices on single-window inputs without condensation. Require
matching detector and score. Do not infer a shared score cell from
score equality alone.

Each new record has four SGR resets, with zero to four moved ahead of
the record. A failed pilot showed that the splitter can join a reset's
final m to the first word. Keep one series with a space after the resets
and another with the space before them. Both have identical visible text.
Check the word and skipped-token counts. The neural inputs can differ
across placements. Compare the two decodes within a placement using
identical logits. Use eight layouts, both people and technical objects
with the same spelling, and 16 names. The author saw the development
results before designing this stress test.

## Interventions

Measure moving a crossing person hit to the aligned span, covering the
union, restricting movement to recognized names after a separator,
and restoring only the separator. Include a delimiter-only alternative
that can run on the original output without decoding again. Reject
automatic changes that lose any marked unit, damage previously untouched
visible text, change a fixed mapping, introduce a whole miss, literal
exposure, unsafe document, alarm, integrity or style failure. Count
wrong roles on completed names and fake changes on moved ranges.
Compare both directions of coverage change independently. Track controls
even when already affected. Recheck promising changes under a second
salt. Never count salt or format repetitions as independent samples.

If automatic completion fails, measure whether the suggested tails
would help review. Charge a suggestion for every proposed tail, including
controls. Credit only newly covered marked text and report complete
repairs separately. Treat role ambiguity as unresolved in the absence
of independent evidence. Do not change the app on these results alone.

## Exploratory follow-up

Trimming separators changed six fixed mappings in the December 20
panel. Test the same mechanism on a deliberately constructed
[repeat suite](../../scripts/studies/crossing-repeat.ts) of 512
colored two-line logs. It showed that even pipe-only trimming can
change another replacement. Compare a sixth policy after seeing this
failure. Limit trimming to one word after a separator and horizontal
space. Decline if another spelling competes for the same person token.
Repeat all screens and compare the five original policies to their
saved results. This policy has seen the failure mechanism and needs
fresh validation before adoption.

The sixth policy changed the unaffected first line in 61 previously
stable pairs after the second line gained a differently punctuated
repeat. Test a seventh policy that restores punctuation at output
assembly while retaining the original fake, seed input and collision
order. Recalculate both sets of offsets and check leftovers, fake
collisions and edits. The existing corrected mapping no longer follows
from the shortened range alone. Treat that discrepancy as a design
question before any production change.
