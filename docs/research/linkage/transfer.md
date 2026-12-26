# Does one pair explain the directory result?

[Plan](transfer-plan.md) · [Cards](transfer-cards.csv) · [Queries](transfer-queries.csv) ·
[Summary](transfer-summary.csv) · [Examples and receipts](transfer.json) ·
[Batches](transfer-batches.json)

One pair accounted for all 273 changed answers in the [first directory
comparison](joint.md) on its primary salt. Here we used 1,024 other
surnames, each attached to a distinct given name, in 32 disjoint groups
of 32. We used eight new salts. Node 24.18.0 generated the private
lines in five formats. The same synthetic operator appeared in each.
We used the shipping Desktop worker for every document.

The recipient knows the public cards. It chooses the unique candidate
whose displayed value occurs in the private output between word
boundaries. It abstains on a tie, no match or an unreadable directory.
We used the correct directory and then the next group cyclically,
with the true operator absent. The recipient does not know which
experiment it is in. Public names were released individually, then
together and together in reverse order. Every public name in all
three presentations received an exact person edit.

## Short forms

With final words on both sides, combining a directory converted
abstentions to **both correct and wrong answers on all eight salts**.
We saw both directions even within a single non-form format on several
salts. The table uses the first salt and the 5,093 fully covered private
queries with the operator present. Each row has up to 1,024 queries.

| Private format | Covered | Right with single cards | Wrong with single cards | New right | New wrong | Previously right, now abstaining |
| -------------- | ------: | ----------------------: | ----------------------: | --------: | --------: | -------------------------------: |
| JSON           |   1,022 |                     126 |                       2 |         1 |         1 |                                0 |
| Node inspect   |   1,023 |                      93 |                       2 |         0 |         1 |                                0 |
| Console table  |   1,004 |                     132 |                       2 |         0 |         2 |                                0 |
| Error string   |   1,021 |                     692 |                       5 |         5 |         5 |                                0 |
| Form           |   1,023 |                     980 |                       0 |         7 |         7 |                                1 |

Of 30 changed decisions, 29 resolved a tie between individually
released displays. There were 13 new correct selections and 16 new
wrong selections. Seven distinct pairs contributed across **six**
groups. Group 25 contributed two pairs. The seventh group with a
changed decision, group 23, lost one correct answer without breaking
a tie. The `groups` column counts all groups with changes. To count
groups that broke ties across formats, the [verifier](../../../scripts/studies/linkage/verify.py)
selects changed decisions with a collision and counts their distinct
group IDs. The same changes occurred without filtering on private
coverage. On the other seven salts, 14–40 covered decisions changed.
Across all eight salts, 2–12 distinct tied pairs contributed per salt.
We counted each raw form once and excluded the second form reader below.
The result transferred. The balance of right and wrong answers varied.

On the first salt with the actor absent there were 45 wrong selections
in 5,093 covered cases in both presentations, with no changed choices.
Across eight salts at most two such choices changed per salt on this
design. The adjacent group is one control, not a random sample of all
directories.

## Two reasons why an assignment changed

The [audit](transfer-audit.json) checked all changes to public displays
after combining the directories. Across the eight salts, 54 of 8,192
short-form assignments changed when two independent cards shared a
fake. Seven more changed because a fake was **another actor's
original**. No normalized full-name display changed.

On salt 0 Kathrada alone became Douglas. An operator named Douglas
was in the same group. Combining the cards made Kathrada become Hilda
in either order. The private form still used Douglas. This accounts
for the lost correct answer. After seeing the result we repeated the
seven cases in the rules engine. Adding only the other original
reproduced the new display in either order. Substituting a control or
keeping the other original restored the isolated display in every case.
These are reduced rules replays, not additional desktop replications.

### A third operator changes without sharing the original collision

The review identified one more [chain](transfer-owners.json) in the
new vocabulary. On salt 2 in group 21, Yost and Osei each became Ora
when released alone. Hahn became Nichole. In the reversed directory
Yost took Ora, Osei took Nichole and Hahn became Dawson. Hahn's
separate queries still matched Nichole in all five raw formats.

We reproduced the separate cards and both 32-card orders byte for
byte against the Desktop captures using rules alone. Then we reduced
the reversed order to Yost, Osei and Hahn. The three assignments held.
Removing either of the first two names restored Nichole for Hahn.
Reserving Ora before processing Osei and Hahn produced Nichole and
Dawson. Reserving Nichole before processing Hahn alone produced Dawson.
Suppressing Osei's reservation of Nichole let Hahn keep Nichole too.
An unrelated reservation had no effect.

This is a fifth selected case of the [generator mechanism](joint.md#testing-the-proposed-cause).
We chose it after seeing the results. Only the original cards and
directories were compared with worker captures. The interventions
used the rules engine and cannot estimate frequency in real logs.

## A decoder changes what the reader can see

For full names on salt 0 the raw reader correctly identified 780/1,024
covered JSON queries, 785/1,024 inspect queries, 398/1,024 console table
queries and 1,005/1,022 errors. On the form it identified **0/1,023**.
Parsing the exact same output with `URLSearchParams` and searching only
the returned operator value gave **280/1,023**. The raw display comparison
expects a space where a form can contain a plus sign. Even parsing cannot
make the displayed values agree if one record received a different
assignment. Both readers abstained on all other covered full-name
queries. No full-name decision changed with directory grouping.

These are deliberately regular inputs. The vocabulary comes from the
same library family as the generator. Assigning names to templates was
independent of their output, but coverage and a successful attribution
can both depend on how the model interprets a particular field.

## Reproduction

Use the [primary setup](README.md#evidence-and-reproduction). The
99,328 requests covered 12,416 unique inputs. The directories contain
three 32-entry blocks of states and normalized display IDs in original
order. `matches` lists IDs in the query that occur on the target or
next directory in at least one presentation. The scorer sees only
IDs from its own roster. IDs are local to the salt. `parsed` is a
second reading of the form. It is not another release. A change counted
in `tied` had a match to multiple individually released cards with
the same display. `other` counts changed decisions that started with
a selection. Compare the three CSV files and parsed JSON.

```sh
node e2e/linkage.ts "$d" transfer
node "$t/transfer-score.ts" "$d" "$out"
python3 -B "$t/transfer.py" "$out" > "$out/transfer-summary.csv"
node "$t/transfer-audit.ts" "$d" "$out"
node "$t/transfer-owners.ts" "$d" "$out"
```
