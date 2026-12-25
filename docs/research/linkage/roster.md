# A broken parser can make a name look safer

[Plan](roster-plan.md) · [Equality records](roster.csv) ·
[Decisions](roster-summary.csv) · [Receipts](roster.json) · [Batches](roster-batches.json)

In one follow-up, Leshy replaced the operator and the resource kind
in a Kubernetes record. The public directory contained the operator's
displayed name. A reader expecting the original text around that name
could no longer find the field. A reader who simply looked for the
displayed name found it.

```text
Public card   full_name="Herman Abshire"
Private line  {"by":"Herman Abshire","op":"list","kind":"Schamberger","ns":"media"}
```

This is actor index 0 in `handoff03`, salt 0. The expected kind was
`PodDisruptionBudget`. The two readers received the same release.

## What the recipient knows

The recipient knows who each public card belongs to and how to read
it. Each card was scrubbed separately. One private follow-up mentions
either an operator on the roster or someone absent. Each of 128
actors appears in each of 72 templates. The authors did not write
these new combinations. We reused their names and formats. Private and
public records are separate and use either a shared salt or different
salts. In this experiment a known identity comes with an earlier
labeled release. Neither reader has to recover the original spelling
from a fake alone.

The template reader requires all text around the field to survive.
The search reader just looks for the public display anywhere between
word boundaries in the released private line. Both require one unique
matching card. A third check deletes the private slot and every edit
touching it, then searches the remaining pieces separately. It uses
annotations only to construct the control. We count the outcomes for
all uniformly chosen subsets of each size, distinguishing the presence
and absence of the true operator. We verified the arithmetic against
every five-card assignment of matches, nonmatches and unreadable cards.
The number of subsets is not a sample size.

## Full names

Of 9,216 private queries, 8,460 had every marked letter and digit
covered. All 128 public cards had exact person edits. Under a shared
salt with the operator present, the template reader succeeded on
7,082/8,460 (83.7%). Searching without the private format succeeded
on **8,101/8,460 (95.8%)**. The additional 1,019 successes came from
24 layouts. All had exact person edits and failed template extraction.
All 359 remaining covered queries lacked an exact person edit.

Across all roster sizes and eight salts there were zero wrong full-name
choices in the covered subset, even with the operator absent. Searching
the surrounding context alone gave no selections. Changing the public
salt removed all full-name selections on this subset. The search reader
also succeeded on 8,101/9,216 unfiltered queries with the original
salt. A directly exposed original can fail to match its public fake.
Failure to match is not a measure of confidentiality.

## Short references

Use the last word of the original name in both the directory and
the private follow-up. Every source final word is distinct. This is
a controlled spelling test. Of 9,216 private queries, 7,423 were
covered. The table shows the search reader with a shared salt, on
salt 0. For the last two columns, change only how often the operator
is on the list.

| Cards | Right if present | Wrong if present | Wrong if absent | Correct among selections at 1% present | At 50% present |
| ----: | ---------------: | ---------------: | --------------: | -------------------------------------: | -------------: |
|     1 |           82.04% |                0 |          0.013% |                                  98.4% |         99.98% |
|     4 |           82.01% |           0.011% |          0.053% |                                  93.9% |         99.92% |
|    16 |           81.90% |           0.056% |          0.214% |                                  79.4% |         99.74% |
|    32 |           81.74% |           0.115% |          0.428% |                                  65.8% |         99.34% |
|    64 |           81.43% |           0.234% |          0.855% |                                  49.0% |         98.68% |

All remaining decisions were abstentions. A blind guess on a randomly
ordered list of 32 is right 1/32 of the time when the operator is
present. When the operator is on just one list in a hundred, there are
99 opportunities to select a wrong name while the operator is absent
for every opportunity to choose correctly. At 32 entries the share
correct among selections at this assumed prior ranged from **29.2%
to 65.8%** across eight salts. Neither prior estimates actual use.

If the public salt differs, on salt 0 at size 32 there are zero correct
selections and 0.957% wrong selections when the operator is absent.
On two other salts there are occasional correct selections even with
different salts. Do not equate any observed match with evidence of a
shared salt. On the primary salt, comparing the last displayed word of
a public **full** name to the short private reference performed poorly
even with a shared salt. At 32 entries with the operator present it
gave 0.16% right and 1.73% wrong. That comparison mixes different
representations of the same original.

## Where did a wrong name come from?

We [traced matches](provenance.csv) after seeing the results, before
sampling any roster. These are candidate matches among all 128 cards.
An individual roster may omit the matching card or contain another
match that forces abstention. Each row describes one private query
and one other actor, not a decision. A single pair can recur across
dozens of layouts.

For last word against last word, salt 0, persistent assignment, there
were 126 wrong candidate matches on covered queries, from 13 ordered
pairs. Of those, 90 were in exact person edits, 28 in an address
covering the name exactly and eight in wider or partial person edits.
For example, the synthetic surname Cairvey became an address containing
`South Randy`. Another operator's card said `last_name="Randy"`.
No part of the private operator's original name needed to survive.

For a full card against a short reference, 199 of 577 wrong candidate
matches survived deletion of the private field on that salt. One came
from `deployctl` turning into `nikolaus`, a word shared by several
public displays. [Examples](provenance.json) give the first occurrence
of each observed combination of source, policy and comparison.
These errors depend on the particular reader, field types and word
boundaries. They are not measurements of human confusion.

## Reproduction

Use the [primary setup](README.md#evidence-and-reproduction). All 1,280
requests overlapping the cleared worker run matched exactly. We used
151,552 requests on 18,688 distinct documents. Compare parsed JSON
and the three CSV files. The Python summary can run on the committed
equality records alone.

```sh
node e2e/linkage.ts "$d" roster
node "$t/roster.ts" "$d" "$out"
python3 -B "$t/roster.py" "$out" > "$out/roster-summary.csv"
node "$t/provenance.ts" "$d" "$out"
```

Each row in `roster.csv` lists actors in digest order. Each character
of `states` marks exact person (e), otherwise full (1), partial (p)
or absent (0) coverage. Dots separate the display IDs. A plus joins
multiple matching IDs. A dash means no value. IDs are local to a salt.
`tail` means the last word of the displayed full name. In the summary
`right`, `wrong` and `skip` condition on presence, `false` and
`abstain` on absence. Blank precision means no selections. The
`unreadable` count applies only to template extraction.
