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
