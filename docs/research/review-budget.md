# Which documents should a reviewer see first?

## Protocol before evaluating the original documents

The [suffix ranking](matched-context.md#error-ranking-depends-on-which-predictions-are-eligible)
excluded errors without a model hit. Test whether changes in the
**whole document** can prioritize uncovered identities when we know
neither their positions nor the number of predictions. This is a
follow-up using known templates and already measured perturbations.
The original inputs, without a suffix, are the new reference condition.
The benchmark and independent campaign assessments remain separate.

Use all 1,536 [prefixes](../../scripts/studies/matched-context.ts)
and the eleven native benchmark adapters at the original score floors
with the engine at `c66c238`. Score what the unmodified input would
export. Run each suffix separately and project its final replacement
mask onto the entire original document. Never export the perturbed
version or give the ranking function the reference span, role,
layout, expected mask or vocabulary. The suffix is an artificial
probe. Adding it changes length and possibly both model and resolver
context. This comparison does not isolate a language effect.

### Review policies

Rank documents by the following fixed rules. A larger score means
earlier review. Uniform sampling is the reference.

- **No hit** prioritizes documents with zero decoded predictions above
  the adapter floor.
- **Confidence** prioritizes the lowest score among all retained model
  spans. Check both choices for empty documents, first and last.
- **Empty output mask** prioritizes documents with zero replacements.
- **Stage disagreement** prioritizes a larger fraction of positions
  where the decoded and final masks differ on the original input.
- **Suffix disagreement** counts probes that changed at least one
  position in the final mask. Use all 32 as the primary estimate.
  Also check a single probe (index 0) and four probes (0, 13, 18, 31).
  The four use different keys and two values of each category.
- **Any additional coverage** counts probes that covered something
  the original final mask did not. Use all 32. This asymmetric
  measure ignores changes that only remove coverage.

Scores are computed without fitting or selecting thresholds. Every
policy ranks every input. Select 154 of 1,536 documents. Also report
77 and 307 as sensitivity checks. At the boundary, give each tied
document equal probability of occupying the remaining places. Report
the number tied, available places and expected selected errors. A
fractional result represents an expectation under uniform tie breaking.
Do not use file order or annotations to break a tie.

### Endpoints and limitations

After ranking, apply the known target positions. The primary outcome
is the expected number of completely missed identities selected, out
of all whole misses, at 154 reviews. Also count any identity exposure
(including partial masks), technical targets touched, either error
and documents with no model span. Report how many whole misses each
method leaves unreviewed. Check whether an observed difference against
uniform sampling survives removing each layout in turn. Use 144
reviews on the remaining 1,440 documents. Keep each adapter separate.

A review is a whole document, even if it has no model spans. Selection
is an upper bound on the number of errors a perfect reviewer could
correct. It does not model human oversight or time. Each artificial
document has one scored target and three quarters contain an identity.
That class balance could favor reviewing documents with no replacements.
The suffix probe costs additional inference and can react to unscored
text. Do not select a shipping policy on these inputs.

## Exploratory sensitivity to the class balance

After seeing the first four adapters, we added a check on the three
quarters of inputs that contain an identity. Keep all personal examples
and all scores fixed. Increase the weight of each technical example to
three, nine or 27, giving identity shares of 50%, 25% or 10%. Retain the
same review fraction of 154 / 1,536. This gives integer weighted budgets
of 231, 462 and 1,155. Recompute the cutoff and selection probability
at the tied score. The number of whole misses stays constant. Only the
competition for review changes. This is a sensitivity analysis on a
fixed panel. Extra weight gives no new independent observations. A
technical document still has one target and a personal document still
has one identity. Do not extrapolate to documents containing both.
