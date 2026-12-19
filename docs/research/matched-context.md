# Does an unrelated field change an earlier decision?

## Protocol fixed before inference

In the [earlier suffix test](observations.md#an-unrelated-name-removed-every-remaining-false-alarm-on-a-service-record),
adding a field changed the length, location of the end of the sequence
and semantic content together. Here the original text stays in place.
Every condition contains a suffix of the same width.

The [fixture](../../scripts/studies/matched-context.ts) has 24 invented
examples per role in 16 layouts. Roles are person, person with an
everyday name, business with legal suffix and technical text. They are
generator assignments. The reader cannot always infer them uniquely.
Each of the 1,536 targets gets 32 suffixes. Change one key among
`name`, `user`, `note`, `text`, and independently change the value among
four unrelated personal names and four UI commands. Some combinations
conflict, such as a UI command under `user`. Keep those separate when
interpreting the effect. All words in the suffix are disjoint from
the target value in that document.

Run the eleven pinned [benchmark adapters](../evaluation/v1/README.md)
one at a time under native Node, using their original calibrated floors.
This study does not change benchmark scores or recalibrate on these inputs.
Check the model files against the archived manifest. Before inference,
[verify](../../scripts/studies/matched-tokens.ts) that each target has
32 distinct token sequences of equal length under each tokenizer.
For GLiNER count the word pieces before the fixed label prompt and special
tokens are added. Stay inside one window. Repeat the first condition
after each block to check for instability on identical input. Report
failed runs instead of falling back to rules.

Compare masks only over the original marked phrase. Count one change
if any source unit changes status, separately for decoded model spans
above the floor and final pipeline replacements. Also count switches
between full coverage and no coverage, changes in whether the entire
target meets its intended mask, and targets with any change. An
identity requires full coverage. A technical label requires no coverage.
This measures replacement positions, not inference of the original
string from context. Ignore type and replacement spelling.

- Compare each unordered pair of keys with the value fixed. Separate
  changes within a key category from changes across categories.
- Compare each unordered pair of values with the key fixed. Separate
  two names, two commands and one of each. Include within-category
  comparisons even if across-category results are larger.
- Compare the first condition with an identical repeat under each
  adapter. Also replay fixed decoded predictions across all suffix
  variants to check whether the resolver alone can change the target.
- For a model span touching a target in the first condition, compare
  the maximum overlapping score with the share of the other 31 masks
  that agree with the first. Rank incorrect target masks first by low
  score or by low agreement. Report the probability of ranking an error
  ahead of a correct prediction, with half credit for ties. Never assign
  a confidence score to a missing prediction. Report this conditional
  analysis separately from all-target changes.

Report by model and role. Also check sensitivity to layout. The
hundreds of pairs per target are repeated measurements, not independently
authored examples. These results cannot estimate real-world prevalence
or identify a particular attention mechanism. Content and token identity
change together. No new rule should be selected using these outputs as
independent validation.

## Exploratory diagnostics

After inspecting initial results, we added [two follow-up checks](../../scripts/studies/matched-diagnostics.ts).
The primary ranking uses the first suffix. Repeat that calculation with
each of the 32 suffixes as the reference. Keep the 31 other distinct
conditions as comparisons. Exclude the repeated baseline. Score the
decoded model and the complete pipeline separately, using the original
model confidence in both rankings. Restrict both to first-hand model
hits under the selected suffix. Also remove the technical class. Every
hit on a technical target fails the raw mask test by definition, which
can affect the pooled ranking. Count one-class rankings as undefined.

When only the pipeline changes the target mask, check for predictions
that cross the suffix boundary. Among cases with no crossing, retain
only those with identical ordered offsets, types and detectors in the
prefix after applying the calibrated floor. Vary only the prefix scores
on the first input with its original suffix predictions. Compare the
resulting sequence of masks with the observed sequence. Conversely, fix
prefix scores to the first set while varying the rest of the input and
predictions. Report whether any masks still differ. The interventions
test the resolver on these particular score substitutions. They cannot
explain why the model emitted those scores.
