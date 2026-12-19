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

## Results

A probe that **added** coverage was more useful than one that merely
changed the mask. At 154 reviews the directional score selected more
whole misses on all eleven adapters. It also beat uniform sampling on
every adapter after removing any one layout. Checking for an empty
output mask beat uniform sampling under the same omissions, without
any extra inference.

The [results](review-budget.csv) count whole misses in the exported
original, then expected whole misses selected. Each row has 1,152
identity targets and 384 technical targets. A large number selected can
reflect a pipeline that misses many identities in the first place.

| Adapter            | Misses | Uniform | No hit | Empty mask | Changed |  Added |
| ------------------ | -----: | ------: | -----: | ---------: | ------: | -----: |
| `gliner-x-small`   |     10 |    1.00 |   3.64 |       9.45 |    6.11 |   7.10 |
| `pii-small`        |    189 |   18.95 |  56.20 |      58.21 |   26.20 |  56.63 |
| `nym-small`        |     18 |    1.80 |   6.29 |       8.56 |    6.00 |   6.95 |
| `nym`              |     14 |    1.40 |   4.71 |       6.14 |    6.20 |   6.58 |
| `pii-nano`         |    148 |   14.84 |  49.09 |      52.64 |   33.00 |  61.14 |
| `pii-medium`       |    172 |   17.24 |  48.96 |      53.62 |   46.29 |  61.44 |
| `pii-large`        |    153 |   15.34 |  45.31 |      48.99 |   50.88 |  59.16 |
| `baltic`           |    131 |   13.13 |  41.38 |      50.06 |   16.00 |  22.81 |
| `multilang`        |    526 |   52.74 |  59.82 |      94.78 |   33.64 |  99.37 |
| `gliner-multi-pii` |    126 |   12.63 |  36.52 |      43.02 |   75.33 | 102.50 |
| `privacy`          |    240 |   24.06 |  43.92 |      63.61 |   54.50 |  72.25 |

The ranking depends on the review budget. Of the ten policies,
additional coverage selected the most whole misses on nine adapters
at 77 reviews, seven at 154 and one at 307. The empty mask led on
the remaining adapters at each budget. For GLiNER X-Small, all ten
whole misses were among the 163 documents with no replacements. At
154 reviews the empty-mask score therefore selects an expected
10 × 154 / 163 whole misses. The additional-coverage score gives 107
documents priority and distributes the remaining 47 places among 1,429
ties. These results depend on how many documents share a score.

**Reviewing false alarms is a different objective.** The same
empty-mask policy selected none of the 226 overwritten technical
targets on GLiNER X-Small at 154 reviews. The symmetric change score
selected an expected 72.9, compared with 19.0 for additional coverage.
The extra context can also make an existing replacement disappear.

### What changes with more technical documents?

With a 10% identity share by weight, additional coverage selected more
whole misses than the empty mask on ten adapters. The exception was
`baltic`. For GLiNER X-Small the empty-mask yield fell from 9.45 to
2.79, while the directional score moved from 7.10 to 7.00. For
Newmean Small the corresponding changes were 58.21 to 25.42 and
56.63 to 59.91. Technical records with no replacements now compete
for the same fraction of review places. The review count rises with
the total weight. This does not hold reviewer time fixed.

These numbers cannot select a production policy. One incidental email
replacement would disqualify an otherwise empty document from the
first group. A useful next test would put unrelated fields in the
same document, include documents with several misses, and compare
one-pass policies with cheaper directional probes. Review time and
inference time need separate measurements.

## Reproduction

The ranking and tie logic are in [review-budget.ts](../../scripts/studies/review-budget.ts).
We reused the [matched-context predictions](matched-context.md#reproduction),
added original inputs and checked that a second pass including the
mixtures reproduced every primary result and hash. The following
command runs both parts from scratch with the same engine. Use the
pinned Node version, local benchmark models and a fresh run ID per
adapter. Replace `nym-small` with each ID from the table.

```sh
root=.benchmark/review-budget
mkdir -p "$root"
git archive c66c238 src/core scripts leshy.config.ts | tar -xf - -C "$root"
git archive f2f2b77 scripts/studies/matched-study.ts scripts/studies/matched-metrics.ts | tar -xf - -C "$root"
git archive e04a141 scripts/studies/review-budget.ts scripts/studies/review-study.ts | tar -xf - -C "$root"
shasum -a 256 -c docs/evaluation/v1/models.sha256
LESHY_LOAD=unknown LESHY_RUN=review-nym-small \
  node --import ./scripts/record-timing.ts "$root/scripts/studies/review-study.ts" nym-small
```

The CSV flattens `all`, `omitted` and `mixtures` by adapter and policy.
The primary rows have a blank omitted layout, technical weight 1 and
budget 154. The uniform row at that budget contains the input,
prediction and decision digests. The policy called `all` counts any
mask change across the 32 probes. The policy called `added` counts
probes with at least one newly covered source position.
