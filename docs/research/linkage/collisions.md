# When the fake becomes a public name

[Protocol](extensions.md#accidental-duplicate-displays-under-keep) ·
[Screen and receipts](collision.json) · [Selected pairs](collisions.csv) ·
[Summary](collisions-summary.csv) · [Batches](collision-batches.json)

In one synthetic record Tevi is private and Salma is a public name.
On the first salt, Tevi alone becomes Salma. When both values are
being replaced, the generator excludes both original spellings. Keep
the second field and the generator is free to call Tevi Salma again.
The first field is still completely replaced. A recipient now sees
Salma twice. We measured equality, not whether a reader would conclude
that both entries refer to one person.

[An earlier example](../revision/corrections.md#what-the-two-panels-missed)
chose the second name after seeing the fake. Here we fixed the sets of
possible names before generating the fakes, then screened every ordered
pair of distinct names in each set by looking up the private name's
isolated fake. This counts opportunities. We ran only the predicted
hits and a matching number of neighboring controls in two-line records.

| Source set                                   | Ordered pairs per salt | Opportunities on salt 0 | Range across eight salts |
| -------------------------------------------- | ---------------------: | ----------------------: | -----------------------: |
| 204 authored first words                     |                 41,412 |                       2 |                      1–4 |
| 216 authored full names                      |                 46,440 |                       0 |                        0 |
| 3,180 first names from the English generator |             10,109,220 |                   3,174 |              3,162–3,175 |

All one-line source fields received an exact rules edit. On the first
salt, the two authored opportunities were Tevi / Salma and Selin /
Ruben. The English set deliberately maximizes overlap with the generator.
Only 36 authored first words are in that English set. These are three
different sampling frames. Zero opportunities among the full names
does not establish that full names cannot collide.

## What the worker actually did

Across eight salts there were 19 authored and 25,372 English selected
positives, each paired with a negative control. In the rules engine
and the built Electron worker every selected pair was eligible, both
fields initially had exact replacements, the public field was restored
and the private field retained an exact edit. Every selected positive
produced a newly equal display. None of the controls did. Restoring
just the public field in the original output without regenerating
anything would have produced zero duplicates on either set. These
are repeated tests of the same mechanism. They do not establish that
all unscreened pairs are negatives. No full-name pairs qualified for
the two-line test.

The [worker](../../../e2e/linkage-batches.ts) handled 152,346 logical
requests as 126,943 distinct requests on 53,837 texts. The first
request for each input clears cached predictions. Each logical triple
contains the first line alone, both lines and both with the second
value kept. `source` and `index` are zero-based private and public
positions in the [ordered lists](../../../scripts/studies/linkage/collision.ts).
`alone` marks equality with the isolated fake, `collision` requires
a changed private fake and `splice` checks the pre-Keep private fake
against the public original. Compare exact spellings here.

## If one name is public and several are private

Choose the public word uniformly, then draw private words without
replacement from the rest of the same set. For each public word count
the private sources that generate it alone. The projected probability
is one minus the share of draws containing none of those sources,
averaged over public words. On salt 0 the English projection goes
from 0.0314% for one private source to 1.98% for 64. The authored
first-word projection goes from 0.0048% to 0.31%. The table in
`collision.json` lists projections for 1, 8, 32 and 64. These are
calculations for isolated mappings. Joint assignment can change the
fakes. Neither projection estimates a rate in customer documents.

[Testing a possible repair](reservation.md) revealed a separate
edit-history problem and a distinction between exact and case-insensitive
equality. The interventions remain research-only.

## Reproduction

Use the [primary setup](README.md#evidence-and-reproduction). The
preparation stage writes the lists and rules controls once. Compare
parsed JSON and check both CSV files byte for byte.

```sh
node "$t/collision.ts" "$d" "$out" prepare
node e2e/linkage.ts "$d" collision
node "$t/collision.ts" "$d" "$out"
python3 -B "$t/extensions.py" "$out" collisions > "$out/collisions-summary.csv"
```
