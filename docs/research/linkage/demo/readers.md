# A change of reader reverses the ranking

[Original question](../README.md) · [Reader design](../reader-plan.md) ·
[Decisions](bigrams.csv) · [Counts](bigrams-summary.csv)

We asked which of two earlier actions belonged to the author of a
follow-up. We kept both pipelines' outputs fixed and changed how the
recipient read them. In 407 of 576 full-name queries, both pipelines
covered every letter and digit of the two actors and the reply author.
The comparison uses those exact 407 queries in every row, with the
same salt across the two documents.

| Reader                                                | Desktop right | Demo right | Only Desktop right | Only demo right |
| ----------------------------------------------------- | ------------: | ---------: | -----------------: | --------------: |
| Compare the three fields using known templates        |           251 |        346 |                 21 |             116 |
| Match adjacent words anywhere on the action lines     |           253 |        215 |                 47 |               9 |
| Ignore adjacent pairs present on both candidate lines |           356 |        355 |                 16 |              15 |

All other decisions in these rows were abstentions. The right and
wrong totals held across eight salts. Even the near tie in the last
row conceals 31 decisions in which just one pipeline gave the reader
a correct answer on the primary salt.

## Why the first reader favored the demo

The original reader knows the literal text around each field. Changing
that text can make a correctly replaced name inaccessible to this
reader. On the primary salt, both releases kept the three relevant
slots readable in 242 cases. Desktop yielded 235 right answers and
the demo 237 there. In 109 more cases, only the demo's slots survived
and all 109 gave correct answers. In 16 cases only Desktop kept the
slots readable, all 16 correct. Neither preserved all three slots in
the other 40. Requiring all four slots, including the failure, would
give 199 and 201 on just 202 queries. Applying this extra filter
changes the population. The main table above keeps it fixed.

## Why the second reader favored Desktop

The second reader knows which two lines are the actions and which
document contains the reply. It splits lowercased NFC text into runs
of letters, marks or numbers. It looks for any adjacent pair of tokens
in the reply that also appears on an action line. It answers only when
exactly one action has a match. It cannot tell a name from a label.

For example, the demo preserved the prefix `Desk chat` in both action
lines and the reply in a `dispatch02` example. The exact name also
matched the right line. Both lines still qualified. In total the
second reader had 136 competing matches and 18 no-match abstentions
on Desktop, versus 171 competing matches and 21 no-match abstentions
on the demo. This reader can benefit when a pipeline damages repeated
text. We did not independently intervene on every prefix.

After seeing these ties we changed **one** rule. Discard word pairs
shared by both candidate lines before checking the reply. The third
row is this post-hoc diagnostic. It resolved another 103 and 140
queries respectively. We have no blind test of that reader.
A [later control](outsiders.md) checks what it does when a third
person replies to the same incident.

## Checks against incidental agreement

With the original two-token reader, removing each name including
intersecting edits yielded 16 right and 16 wrong calls on Desktop,
15 right and 15 wrong on the demo, for the same primary-salt subset.
Changing only the reply salt gave the same totals. Removing common
pairs gave 29 right and 29 wrong on each context-only control. With
final words in the reply and failure, on 277 commonly covered queries,
the original two-token reader made eight right and eight wrong
selections on each pipeline. Full-name results do not carry over to
abbreviations. On all 576 full-name queries, including uncovered
values, the unfiltered two-token reader made a wrong call on the demo.

These rules simulate specific recipients, not people in general. The
first reader was fixed before scoring the original study. The next
was designed after observing the template effect, and the third after
seeing the second one's errors. This is a sensitivity analysis, not a
contest to find the best reader. Changing a recipient can be enough
to change which system looks most helpful.

## Reproduction

After both [worker captures](../README.md#evidence-and-reproduction),
use the Desktop directory as `$d`, the demo directory as `$w` and their
respective results directories as `$out` and `$web`.

```sh
node "$t/bigrams.ts" "$d" "$w" "$web"
python3 -B "$t/bigrams.py" "$out" "$web" > "$web/bigrams-summary.csv"
```

The Python summary checks every template choice and coverage mask
against both original worker tables. `Search` uses any word pair and
`Distinct` discards common pairs. `Context` and `Blank` respectively
remove the identity-bearing portions. `Ties` marks a match on both
action lines for the unfiltered reader. `gained` and `lost` compare
each method with template extraction, including when a control
intentionally lacks the name.
