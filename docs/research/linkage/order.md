# The first entry gets the shared name

[Design](order-plan.md) · [Paired records](order.csv) · [Class sizes and exact counts](order.json) · [Worker capture](order-batches.json)

Wera and Ines are different operators. In separate records, both became
Braxton. Scrub the same two lines together and Leshy gives them
different names. Which person is Braxton?

| First line     | Second line     | Who appears to be Braxton? |
| -------------- | --------------- | -------------------------- |
| Wera → Braxton | Ines → Salvador | Wera                       |
| Ines → Braxton | Wera → Della    | Ines                       |

These are the first colliding authored words in source order on salt 0,
indices 9 and 48. The fields are `first_name` in all four inputs.
Suppose the recipient knows Wera's display from an earlier single
record. Both joint releases have a unique match. One points to the
wrong person. An observer who also knew Ines's earlier display could
recognize the ambiguity. The experiment grants only Wera's.

## How many separately processed entries share a display?

We ran one card per distinct source spelling for each of three lists.
All 3,600 per-list observations per salt had exact field replacements
and matched the corresponding isolated rules results in Electron.
Some first words are in both lists. We make no claim that these lists
represent names in production.

The question is whether **any two** separately scrubbed entries in a
uniform sample without replacement share a display. For each salt,
group the measured outputs by exact spelling. If a display occurred
for three different inputs, there are three ways to include it once
and one way to omit it. Multiplying these choices over displays while
tracking group size counts all groups with no duplicate. Subtract
from all possible groups. The following percentages are exact finite
population calculations rounded for display.

| Sources on salt 0                   | 2 entries |     8 |     32 |     64 |
| ----------------------------------- | --------: | ----: | -----: | -----: |
| 204 authored first words            |    0.039% | 1.07% | 17.28% | 54.52% |
| 3,180 English generator first names |    0.045% | 1.25% | 20.01% | 59.74% |
| 216 authored full names             |         0 |     0 |      0 |      0 |

Across eight salts the 32-entry result ranged from 9.28% to 31.11%
for the authored words and 19.30% to 20.02% for the English stress
list. No two authored full names shared an isolated display. The
group event differs from a specified operator being confused with
someone else, and from [matching a public original](collisions.md).
This calculation makes no prediction about how many people a human
would misidentify.

## What happens when both lines are in one document?

For the authored first words we found 4–16 colliding unordered pairs
per salt out of 20,706. We tested all 66 pair and salt combinations,
plus the first 128 collisions per salt in the English list (1,024
more). Both lines had exact edits in both orders in every trial.
The shared display went to the first actor in **all 1,090** selected
cases. Both actors changed display on reversal. Every paired negative
control identified the right actor in both orders and neither actor's
display changed. Control pairs can recur.

The original order scorer checked field boundaries and reconstructed
each output, but did not check entity type. On December 26 we added
that assertion and replayed all eight saved worker captures. Across
32,870 requests, the scorer verified 37,228 edits labeled `person`,
one per field. The [receipts](order.json) include the edit counts.
The [decision table](order.csv) was byte-identical. The offline
verifier checks the counts against the number of fields. Checking
the type labels again requires the worker captures.

These results follow the [generator's assignment order](../../../src/core/engine.ts).
The first whole identity can take an unused candidate. A different
identity cannot take it again in that document. This behavior explains
how the same salt can support both local uniqueness and a misleading
link to another document. We selected pairs on isolated output equality,
so the order experiment tests a mechanism, not its frequency in traffic.
It needs no manual correction. It does not imply the same behavior for
a reference already recognized as part of a larger name.

## Reproduction

Use the [primary setup](README.md#evidence-and-reproduction). The
worker ran 32,870 requests on 7,916 distinct input strings. Compare
parsed JSON and check the CSV byte for byte. `first` and `second`
give the decision with X first and second. `c` and `w` mean correct
and wrong. A dash means abstention, a question mark ineligible.
`hit` denotes a predicted collision and `same` an observed isolated one.

```sh
node "$t/order.ts" "$d" "$out" prepare
node e2e/linkage.ts "$d" order
node "$t/order.ts" "$d" "$out"
```
