# Prioritizing review when a document contains several fields

## Protocol before scoring

The [single-target study](review-budget.md) gave a simple check for
documents with no replacements an advantage. One correctly detected
email can hide a missed name from that policy. Test whether a second
model can identify such omissions. Use the complete desktop and demo
pipelines at `ee883a3` on WebAssembly in Node. Do not combine their
predictions or change an export.

Use two existing regression suites separately. The [validation set](../../scripts/race/corpus.ts)
contains 2,505 documents, including 612 clean controls and 1,767
documents with multiple marked fields. The [transfer set](../../scripts/studies/transfer.ts)
contains 9,216 documents, including 2,304 controls and 2,304 with
multiple marks. Prior experiments used both suites. Neither is an
independent test. Keep the final campaign holdout separate.

### Fixed scoring rules

Start with each shipping model in turn. Use only its unmodified
output for the error counts. Compare these whole-document review
priorities without using annotations for ranking.

- Review uniformly, prioritize no replacements, or prioritize no model hits.
- Rank by the lowest decoded confidence with empty predictions first.
- Rank by the fraction of input positions where the decoded and resolved
  masks differ. Also count positions present only in the decoded mask.
- Compare the final mask with the other model's final mask. Score any
  difference, any added coverage, the fraction of the full input that
  gains coverage and the number of newly covered units. As a control,
  also count the units that lose coverage.
- Run the same pipeline again with the first [suffix](../../scripts/studies/matched-context.ts)
  appended (`name="Alex Park"` on a new line). Compare the same five
  signals on the original positions. Ignore the suffix in the score.
  This is one extra inference, as is running the other pipeline. The
  costs need not be equal.

Review the nearest integer to 10% of all documents, with 5% and 20%
as secondary checks. Use [uniform tie breaking](review-budget.md#review-policies).
The primary comparison is the number of documents containing a completely
untouched marked occurrence selected by the **number of units added by
the other pipeline** versus the same measure for the appended line.
Use the paired baselines above to interpret both. Report each task and
direction separately. Do not fit thresholds.

### Endpoints

Count a whole miss when no source position in a marked occurrence
is replaced. Report documents with a whole miss, documents with
any uncovered marked position, whole misses in documents with other
replacements, and clean documents changed. Also count documents
where the second mask actually touches a wholly missed occurrence.
A selected document may have an error far from the difference that
caused its selection. Report how often the second mask points at the
missed occurrence, including complete coverage. Separately count whole
misses with no change anywhere in the document mask.

Rank first on the full suite. Within the selected documents, break down
whole misses by single or multiple marks. Repeat ranking within the
subset with at least one original replacement. This second population
cannot benefit from empty-mask prioritization. Document selection
assumes a perfect reviewer and equal cost per document. Multiple marks
can refer to the same person. Repeated layouts limit generalization.
Counts of source positions use UTF-16 units, including punctuation.

## Results

The other model found more documents with a whole miss than appending
one extra name in every comparison at the primary budget. For desktop,
a signal from the first inference found more than either. For demo,
running desktop identified many of the exact positions that needed
review. The value of disagreement depends on the direction.

| Suite and starting pipeline | Documents with a whole miss | Uniform | Empty mask | Other model adds | Extra line adds | Best measured policy at 10%      |
| --------------------------- | --------------------------: | ------: | ---------: | ---------------: | --------------: | -------------------------------- |
| Validation, desktop         |                          88 |     8.8 |        0.0 |             28.4 |            12.3 | Decoded versus final mask, 44.0  |
| Validation, demo            |                         496 |    49.7 |       26.0 |            216.3 |            80.5 | Fraction added by desktop, 227.0 |
| Transfer, desktop           |                         496 |    49.6 |      213.5 |             87.2 |            68.9 | Empty mask, 213.5                |
| Transfer, demo              |                       2,582 |   258.3 |      475.8 |            580.0 |           261.5 | Units added by desktop, 580.0    |

Entries are expected counts at 251 or 922 reviews. The last column
selects a maximum after measuring all 16 policies. See the [complete
results](mixed-review.csv) for tie sizes, other budgets and secondary
endpoints. A single policy can have thousands of ties. On desktop
transfer, only 574 documents gained any coverage from demo, so 348
of 922 places went to a uniform sample of the other 8,642 documents.

### Finding a document and locating its error

On validation, desktop selected by added demo coverage would send
28.4 documents with a whole miss to review. Only 13 had new coverage
on a missed occurrence, and only seven contained a whole miss that
demo covered completely. In the reverse direction, 215.3 of 216.3
had a new overlap and 128.1 had a complete repair. On transfer the
corresponding overlaps were 66 of 87.2 and 580.0 of 580.0.
These are document counts. A complete repair of one occurrence does
not establish that a document is safe to export.

The empty-mask signal fails on desktop validation because all 88
documents with a whole miss also have another replacement. Transfer
has 223 whole-miss documents with no replacements. Restricting review
to documents with a replacement leaves 273 desktop transfer errors.
At 825 reviews the fraction of positions where the decoded and final
masks disagree selected 81, compared with 52.8 using units added by
demo and 27.3 uniformly. The same one-pass signal selected 54.7 of
88 desktop validation errors at 198 reviews. It can favor formats
where rules add many fields even if none points at the omission.
Confirm that distinction before using it to highlight specific text.

### Reproduction

Archive `src/core`, `leshy.config.ts`, `scripts` and `tests/fixtures`
from `ee883a3` in a directory under the repository. Overlay
`scripts/studies/mixed-review.ts`, `mixed-study.ts` and `review-budget.ts`
from `6b8edf5` in that archive's studies directory. From the repository
root run the archived [mixed-study.ts](../../scripts/studies/mixed-study.ts)
with `validation` and `transfer` as separate arguments in separate runs.
The decision digest includes both masks, confidence scores and hashes
of the original and extended predictions from both pipelines. Reuse
of existing suites limits generalization. These rankings measure review
yield under a fixed document count. They do not measure reviewer time,
inference cost or whether a human would recognize a miss.
