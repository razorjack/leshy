# The same number of wrong links can hide almost complete turnover

[Plan](rotation-plan.md) · [Matched cards](rotations.csv) ·
[Counts](rotation-summary.csv) · [Selected examples](rotation-examples.json)

We changed the public directory while keeping each private release
fixed. A recipient who knows the display for each of 32 operators
looks for exactly one of those displays. If the true actor is absent,
every choice is wrong. We tried each of the 31 absent groups separately
for every query in the [five-format experiment](README.md#five-ways-to-write-the-same-record).
This is a sensitivity analysis on known outputs.

## What changing the public salt removed

On the same 29,616 covered short-form queries across eight salts, the
true group gave the Desktop reader 12,263 correct choices and 34 wrong.
Changing just the directory salt to the next one cyclically gave
**three correct choices and 169 wrong**. The demo went from 29,226
correct and zero wrong to six correct and 284 wrong. All remaining
answers were abstentions. In one form, Bahringer became Alma under
both salts. Some matches survive by coincidence.

With the operator **absent**, the counts barely changed. The actual
choices did. The table counts the same 29,616 queries against 31
alternative directories each. The last column requires the same query,
salt index, directory and selected actor in both conditions.

| Private release | Wrong with shared salt | Wrong with different salt | Wrong both times on same query and directory | Same wrong actor both times |
| --------------- | ---------------------: | ------------------------: | -------------------------------------------: | --------------------------: |
| Desktop         |                  6,557 |                     6,537 |                                          113 |                           5 |
| Demo            |                 12,533 |                    12,504 |                                          210 |                           5 |

On Desktop the errors involved 2,476 distinct unordered pairs of
actors before changing the directory salt and 4,050 after. Only 25
pairs appeared in both sets. On the demo the counts were 1,744,
3,433 and 15. We checked these intersections after seeing the totals.
The same pair can contribute in both directions under a shared
assignment, and each name appears in several formats. Counts do not
measure independent events or a real recipient's probability of error.
The changed salt is one cyclic pairing of eight salts.

All 31 offsets produced some errors for short references. Under a
shared salt the count per offset ranged from 164 to 270 on Desktop
and 316 to 501 on the demo. Using each pipeline's own covered queries
instead gave 235 to 368 and 316 to 501. Removing the operator and
every edit touching it left four Desktop choices and zero demo choices
on common coverage across all absent groups. This control uses the
original salt. It isolates what the surrounding text can do alone.

## Three ways to pick the wrong person

1. **Identical full names in the output.** In group 17 on salt 3,
   Vesta Zuma became Allen Barton. In group 18 Wyman Brown also became
   Allen Barton. Giving the reader group 18 made a unique match to
   the wrong actor. This one pair explains both Desktop errors and
   all four demo errors in the original next-group test on raw full
   names across all salts.
2. **Different names that match the same search.** In group 20 on
   salt 1, Coralie Koch became Israel Kozey-MacGyver. In group 31
   Isobel Leffler became Israel Kozey. The reader accepts a hyphen
   as a word boundary. It can select Leffler without an identical
   assignment. This is a property of the specified reader.
3. **A non-name edited into a name.** In a console table on salt 4,
   Desktop changed Ashley to Michele and the task `retry` to `belinda`.
   A different group's card for Kalyan read Belinda. Even after
   dropping the operator the reader still found that card. The demo
   preserved `retry` in this example. This case uses a short form.

With full names, only seven of the 31 offsets produced an error with
a shared salt. Across 37,752 commonly covered queries, each evaluated
31 ways, Desktop made 31 wrong choices and the demo 38. Counts per
offset ranged from zero to 12 and zero to 15. There were **six**
distinct actor pairs on either pipeline. Five shared an exact public
display and the sixth was the hyphen example. The two pipelines' own
covered sets gave 32 and 38 errors. Changing the directory salt on
common coverage gave 27 and 32 wrong choices, across nine offsets.
Removing the name and intersecting edits yielded none on either.
The earlier zero on the [128-actor panel](../roster.md#full-names)
does not generalize to this vocabulary and these groups.

## Reproduction

After [both captures](README.md#reproduction), run the following.

```sh
node "$t/rotation.ts" "$d" "$w" "$web"
node "$t/rotation-examples.ts" "$d" "$w" "$web"
python3 -B "$t/rotation.py" "$out" "$web" > "$web/rotation-summary.csv"
```

Position `32 * group + actor` identifies an actor in the panel.
The six match columns list global card positions separated by dots.
A dash means no match. `Other` rotates only the cards. `Context`
removes the operator from the query and searches the two pieces
separately. Offset 0 is the true group and 1 is the original next
group. The scorer checks both against the earlier tables. `absent`
pools offsets 1 through 31 and deduplicates unordered pairs. `shared`
counts wrong selections where the owner's card and the chosen
actor's card have the same display within that public salt. The
[offline verifier](../../../../scripts/studies/linkage/verify.py)
also checks turnover across the two public salts.
