# Does an unrelated replacement hide a miss from review?

## Protocol before measuring the intervention

The [mixed-document study](mixed-review.md#results) found that desktop
had no whole misses in validation documents without replacements.
On transfer the same empty-mask policy led at all three budgets.
The suites differ in many ways. Test the effect of adding a single
unrelated line to the same input.

Keep the two suites, engine at `ee883a3`, WebAssembly pipelines and
uniform tie breaking. Compare the original with two equal-length
suffixes, each starting on a new line. Use `notify="qa17@lab.invalid"`
for an email and `notify="qa17-lab-invalid"` for a technical identifier.
A rules-only check on each suffix in isolation replaced only the email.
Check the suffix coverage in context. Equal UTF-16 length does not imply
equal tokenization.

For each condition, score errors only at original annotations. Measure
whether the original resolved mask changed and how often a document
gained or lost a whole miss. Include the appendage in review priorities.
Compare no replacements, fraction of input where the model and resolver
disagree, units added by the other model, and uniform review at 10%.
Report 5% and 20% as secondary checks. Count whole-miss documents sent
to review, and how many have a missed occurrence touched by a score's
evidence. Rule-only additions on other text cannot locate a whole miss.

Separate ranking effects from changes to detection. For each extended
input also construct a scoring control that concatenates its actual tail
masks with the original masks, holding every original decision fixed.
Compare selected whole misses with the original ranking in this control
and in the actual rerun. Report both pipelines separately. Mark this
as a follow-up on previously studied synthetic inputs. Never add the
suffix to user text or merge the two models' outputs in the app.

## Results

An unrelated email removed all discrimination from the empty-mask
policy. The email was fully covered on every input in both models
and both suites. Consequently every document tied. With 922 reviews
among 9,216 desktop transfer inputs, the expected number of whole-miss
documents selected fell from 213.5 to 49.6 **even with the original
decisions fixed**. These fractional counts are expectations under
uniform tie breaking. One document can contain several missed values.

The actual model run changed the earlier mask on 1,213 desktop
transfer records. It created whole misses in 207 documents and
eliminated the last whole miss in 73. The altered prevalence raised
the expected number selected by uniform review from 49.6 to 63.0.
That increase reflects more mistakes to find. It provides no evidence
that the ranking improved.

### Changes to the original text's coverage

| Suite and pipeline | Original whole misses | Email, new / cleared | Email, final | Label, new / cleared | Label, final |
| ------------------ | --------------------: | -------------------: | -----------: | -------------------: | -----------: |
| Validation desktop |                    88 |               14 / 5 |           97 |               13 / 5 |           96 |
| Validation demo    |                   496 |              56 / 85 |          467 |              48 / 50 |          494 |
| Transfer desktop   |                   496 |             207 / 73 |          630 |             242 / 52 |          686 |
| Transfer demo      |                 2,582 |            125 / 336 |        2,371 |             96 / 295 |        2,383 |

The label control was **not inert**. Desktop replaced the entire
technical value on 259 validation and 2,079 transfer inputs. Demo
never touched that line. Even there the label changed the original
mask on 314 validation and 1,360 transfer rows. The added line can
change inference, resolution and the score used for ranking. These
data do not isolate which model mechanism changed a prediction.

### What 10% review selected on transfer

| Pipeline and condition      | Uniform | Empty mask | Model vs resolver | Other model adds coverage |
| --------------------------- | ------: | ---------: | ----------------: | ------------------------: |
| Desktop original            |    49.6 |      213.5 |             154.8 |                      87.2 |
| Desktop email, fixed prefix |    49.6 |       49.6 |             153.0 |                      87.2 |
| Desktop email, rerun        |    63.0 |       63.0 |             130.0 |                     115.6 |
| Desktop label, fixed prefix |    49.6 |      153.0 |             139.9 |                      87.2 |
| Desktop label, rerun        |    68.6 |      212.0 |             151.9 |                     121.4 |
| Demo original               |   258.3 |      475.8 |             196.0 |                     580.0 |
| Demo email, fixed prefix    |   258.3 |      258.3 |             202.3 |                     580.0 |
| Demo email, rerun           |   237.2 |      237.2 |             185.0 |                     546.3 |
| Demo label, fixed prefix    |   258.3 |      475.8 |             193.5 |                     489.8 |
| Demo label, rerun           |   238.4 |      464.9 |             189.0 |                     535.2 |

The demo label control illustrates a second ranking problem. When
we held the prefix fixed, only desktop redacted the added label.
The peer score favored these extra desktop replacements, even though
the errors we wanted to find were elsewhere. Expected selections
fell from 580 to 489.8 with identical original masks. On validation
the same control moved the count from 216.3 to 218.8.

After the real email rerun, desktop stage disagreement selected 130
transfer documents with a whole miss. Its evidence touched a missed
value in 108. The peer signal selected 115.6 and localized 90. On
demo, the peer signal selected and localized 546.3. Touching a missed
value does not guarantee that a reviewer will identify it. No human
review or production prevalence was measured.

### Reproduction

The [complete table](review-appendix.csv) includes 5%, 10% and 20%
budgets, counts at ties, tail coverage, expected selections and
evidence localization. Use the same frozen engine and suites as
[mixed review](mixed-review.md). In a temporary directory under the
repository, archive `src/core`, `leshy.config.ts`, `scripts` and
`tests/fixtures` at `ee883a3`. Overlay the four study scripts
`append-study.ts`, `append-review.ts`, `mixed-review.ts` and
`review-budget.ts` in `scripts/studies` from `ce72d09`. Run from the
repository root, pointing the path at the extracted copy.

```sh
node .benchmark/append-root/scripts/studies/append-study.ts validation
node .benchmark/append-root/scripts/studies/append-study.ts transfer
```

The original scores and cutoffs matched the earlier ranking study.
Both fixed-prefix conditions had zero changed prefix masks and zero
new or resolved whole-miss documents. This is a follow-up on previously
used inputs, under shared machine load. No extra inference or review
policy was added to the app.
