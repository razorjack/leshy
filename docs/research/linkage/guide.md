# Evidence guide for the fourth study

Working notes updated 26 December 2026 for the [unpublished draft](../drafts/unique-pseudonym.md).
The research question is which
relationships a recipient can infer from a particular export, and
whether they help the recipient answer the debugging question.

## Checking the evidence

Start with the [primary design](protocol.md) and [observed outcomes](README.md).
The [release replay](../../../scripts/studies/linkage/replay.py) works
from text and edit ranges on the first salt. The [full offline
check](../../../scripts/studies/linkage/verify.py) also regenerates
the summaries, the [opening figure](../drafts/operator-order.svg) and
the [reader comparison](demo/reader-choices.svg). The [short worker replay](README.md#short-worker-replay)
requires the model assets. It repeats actual inference on both builds.
The latter two checks cover different questions.

## What to lead with

Start with Wera and Ines and the directory experiment. Compare the
result with the two-action incident later in the article. In
the first example, the same display refers to a different person after
reordering. In the second, a repeated reference is easy to recognize
but hard to attribute. Both can occur while every marked name is
covered. Show the previous public release explicitly. Without it
there is no reason to infer Wera from the display Braxton. With only
Wera's earlier card, the recipient can mistake Ines for Wera when
Ines comes first. With both earlier cards, the recipient can see
that either person could have been Braxton.

Use the [matched spelling comparison](README.md#the-case-where-the-two-questions-diverge)
for the debugging task. Keep the 240 questions fixed across spellings.
Use the [exact private-field comparison](joint.md#pair-the-decisions-including-abstentions)
to rule out an incidental match in the surrounding text. Count the
one colliding pair separately from the 234 decisions it changed.

The most useful causal result is the third person's name. Show the
three singletons, both two-line deletions and the full triple. Then
show the tests that place and remove an occupied name in the generator.
Follow that small example with the replication on other names, including
the result on full names. Avoid an opening based on the percentage of
templates or on a large count of repeated queries.

Close the example by asking what happens if neither operator sent
the follow-up. In [one released log](demo/outsiders.md#a-worked-case)
the pair `INFO msg` sufficed to choose the wrong action. The third
person here is an unrelated reply author. The third person in the
generator intervention above has a different role. Keep the tests
separate. One varies the reader's evidence, the other varies how the
redactor assigns names.

## Claim checks

| Proposed claim                                                               | Evidence to use                                                                                                            | Limit to state alongside it                                                                                                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A repeated reference can link records without resolving an earlier action.   | [Same four slots, two tasks](README.md#the-case-where-the-two-questions-diverge)                                           | The exact-match reader has public templates. The stricter filter was chosen after the first result.                               |
| A unique name match can point to the wrong person.                           | [Reversal](order.md), [known and absent actors](roster.md) and [both Desktop controls](controls.json)                      | A known person comes with a labeled earlier release. A wrong candidate does not prove a person believed it.                       |
| Local uniqueness can create new wrong answers.                               | [Paired directories](joint.md) and [new vocabulary](transfer.md)                                                           | The 273 changes in the first comparison came from one pair. Joining can help too. Full-name grouping had no effect on that panel. |
| A third actor's display can depend on two earlier assignments.               | [Removal, insertion and placebo](joint.md#testing-the-proposed-cause)                                                      | Four selected triples share some actors. Only three salts contributed. The generator interventions are local Node replays.        |
| A correction can make two people appear to share a name.                     | [Preselected opportunity counts](collisions.md) and [rejection policies](reservation.md)                                   | Separate vocabulary opportunity, actual Keep outcome and reader judgment. Only the first two were measured.                       |
| The reader changes the measured result.                                      | [Broken parser](roster.md), [form decoding](transfer.md) and [visible shape](appearance.md)                                | Search also produces false links. The strongest shape results use deliberately introduced cues.                                   |
| Field order can create a false attribution.                                  | [Reader comparison](demo/readers.md), [unrelated replies](demo/outsiders.md) and [matched figure](demo/reader-choices.svg) | A later control on known layouts. Test a new task before predicting human decisions.                                              |
| Changing a salt can preserve the error count while changing who is selected. | [Two workers](demo/README.md) and [all 31 absent directories](demo/rotation.md)                                            | The same queries recur under every directory. We tried one cyclic rotation of the public salts.                                   |

## What should remain secondary

- The 358 in-pair questions with an eligible [outsider control](demo/outsiders.md)
  are a subset of the 407 [reader questions](demo/readers.md).
  The review found that weighting layouts equally reversed the
  diagnostic reader's three-answer advantage on the demo by less
  than a tenth of a percentage point. Treat that result as a near tie.
- Hidden identity is not recoverable in the identical-input controls.
  Report these as limits. Do not count them as detection failures.
- Changing only the roster salt leaves the incident's two documents
  unchanged by design. Retained utility in this arm is a control.
  A follow-up whose author becomes known can still provide the link.
- The [paired submission](paired.md) and [type exchange](types.json)
  show a separate way to change identity assignments. They could
  support a sidebar on context sensitivity.
- Raw search and form decoding operate on the very same output. A zero
  score for one limited reader cannot justify a safety guarantee.
- The older [program wording experiment](../help-observer/README.md)
  asks what a change to public context reveals about a private value.
  Its denominator, background knowledge and success definition are
  different. Keep it separate from identity matching across releases.

## Decision and open questions

The evidence supports an engineering article about specific failure
modes. It does not show that realistic replacements are generally
unsafe, that a different scope is always preferable or that the
frequency of these events is known in real tickets. Leave the default
unchanged. A user can need a stable name to trace an incident across
days. The recipient of one release can later obtain another.

Before a product recommendation, test a realistic task where the
operator has to choose the boundary. Give the reader an unknown
number of actions and allow the reply author to be absent. Include
context alone, a visible group identifier and a linkable public
follow-up. Make any study using people a separate decision. Keep all
cases synthetic. [Prior work](../literature/README.md) already documents
spurious links from surrogate reuse. The narrower contribution here is
the change from ambiguity to a wrong unique choice across exports,
and the ability to reproduce or undo that change in the generator.
