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
