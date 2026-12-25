# The reply could belong to neither operator

[Plan](outsider-plan.md) · [Trial decisions](outsiders.csv) ·
[Summary](outsider-summary.csv) · [New replies](outsider-replies.json) ·
[Worker receipts](outsider-batches.json)

One reader attributed 310 of 358 follow-ups correctly on Desktop
and made no wrong choices. Then we let a third person reply to the
same incidents. That reader attributed 29 of 179 unrelated replies
to one of the operators. **Every one of those 29 choices survived
removing the names.**

![Matched questions with and without the reply author among the operators](reader-choices.svg)

## A worked case

Here are two actions and a third person's reply in the Desktop output
for `handoff12`. We omit the failure line, which the reader ignores.

```text
time=08:10 level=INFO msg="paused compaction" stream=orders actor="Lindsay Hickle"
time=08:12 level=INFO actor="Josefina Hand" msg="added broker" rack=west
time=08:20 level=INFO msg="requested lag report" actor="Serena Hodkiewicz" scope=cluster
```

The [word-pair reader](readers.md) sees `level INFO` on both lines.
It abstains. The diagnostic reader discards pairs common to both
actions. It still sees `INFO msg` on just the first action and in the
reply. It picks the first action. If Josefina Hand replies in that
same format, the name matches the second action and the field order
matches the first. The reader abstains. If Lindsay Hickle replies,
both clues point to the first action. That looks like a success.

After seeing this example, we [tested the reader](../../../../tests/research-linkage.test.ts)
on the released strings. Changing only `msg` to `note` in the
third person's reply restored abstention. Changing only `cluster`
to `all` did nothing. Moving the actor before the message, preserving
every word, switched the wrong attribution to the second action.
This last intervention changes the reader's input after scrubbing.
It makes no claim about how the model would process a reordered log.

## What we held fixed

Each of 72 layouts supplied two operators and an unrelated person
originally used as a roster decoy. For each of the four action-order
and failure-owner combinations, we compared three replies. The reader
saw one reply at a time. We reused both original replies and the
incident without changing a byte. We ran each third person's reply
through both workers with the cache cleared. In each worker, 24
repeated control requests matched the original results exactly.

For the main comparison we require all five fields to be covered on
both pipelines. These are the two actions and all three possible
replies. That leaves 179 groups from 50 layouts, including 358
questions with the author present and 179 with the author absent.
The [original 407 questions](readers.md) required only the two
actions and the single reply under consideration. The stricter
comparison answers a different question.

| Reader               | Correct when present, Desktop / demo | Wrong when present | Chose an action when absent, Desktop / demo |
| -------------------- | -----------------------------------: | -----------------: | ------------------------------------------: |
| Known templates      |                            220 / 303 |              0 / 0 |                                       0 / 0 |
| Any adjacent pair    |                            215 / 181 |              0 / 0 |                                     16 / 15 |
| Discard common pairs |                            310 / 313 |              0 / 0 |                                     29 / 29 |

All remaining answers were abstentions. In both pipelines the last
row's false choices came from eight layouts. Of the 29 choices, 27
were the same across pipelines. The two other cases per pipeline
were different. Dropping common pairs created 13 new false choices
on Desktop and 14 on the demo. In every false case for that reader,
one matching operator received the right answer, the other got an
abstention, and the unrelated person was assigned to the first of
those two. We noticed this pattern after scoring.

Removing each identity and every intersecting edit from the two
actions and the reply left all the false selections unchanged on
both word-pair readers. The reader searched the remaining pieces
separately. This control establishes that surrounding text sufficed.
It cannot establish how a person would read these tickets.

## Does each layout tell the same story?

We checked [equal layout weights](weights.csv) after scoring. Some
layouts supply more covered questions than others. Average the share
correct within each contributing layout first, then take the mean of
those shares. For full names on salt 0 the results were as follows.

| Reader               | Original 60 layouts, Desktop / demo | Stricter 50 layouts, Desktop / demo |
| -------------------- | ----------------------------------: | ----------------------------------: |
| Known templates      |                     59.93% / 84.51% |                     60.42% / 84.75% |
| Any adjacent pair    |                     63.54% / 51.88% |                     62.25% / 50.25% |
| Discard common pairs |                     87.92% / 86.18% |                     87.50% / 87.42% |

The first two readers still favor different pipelines. The third
illustrates why we would call the result a near tie. On the stricter
comparison the three-question lead for the demo becomes a margin of
**one twelfth of a percentage point** for Desktop with equal layout
weights. Desktop led on seven layouts, the demo on six and the other
37 tied. On the unrelated replies both had a mean false attribution
share of 15% with equal layout weights. No weighting restores the
layouts excluded by the coverage requirement.

## Sensitivity

- Across all eight salts the full-name table did not change. Omitting
  any one author family still favored the demo with known templates
  and Desktop with any adjacent pair. Discarding common pairs left
  the two pipelines tied or the demo ahead by two to four correct
  answers on the remaining covered groups.
- Across all 288 groups, including incomplete coverage, the three
  readers respectively gave 328, 347 and 476 right selections on
  Desktop and 412, 254 and 420 on the demo out of 576. On these
  positive questions the latter two readers each made one wrong
  choice on the demo. All other errors were abstentions. With a
  third author the false counts were 0, 21 and 34 on Desktop and
  0, 20 and 34 on the demo.
- With final words in the failure and reply, 97 covered groups
  remained across 27 layouts. On each pipeline the template reader
  abstained throughout. The other readers made four right and four
  wrong, then twelve right and ten wrong out of 194 positive questions.
  They also falsely attributed four and twelve third-party replies
  respectively.

The readers, layouts and assignments come from the earlier work.
These are new combinations on known templates. The extra condition
tests a false attribution the closed task could miss. It supplies
neither independent validation of a new reader nor the prior probability
that the actual author is among the candidates.

## Reproduction

After [the main runs](README.md#reproduction) and [both word-pair
readers](readers.md#reproduction), use the same local builds and shell
variables.

```sh
node "$t/releases.ts" "$d" "$w" "$out"
node e2e/linkage.ts "$d" outsiders
node e2e/linkage-demo.ts "$w" outsiders
node "$t/outsider-score.ts" "$d" "$w" "$web"
python3 -B "$t/outsiders.py" "$web" > "$web/outsider-summary.csv"
python3 -B "$t/weights.py" "$web" > "$web/weights.csv"
python3 -B "$t/reader-figure.py" "$web" > "$web/reader-choices.svg"
```

Each five-character coverage field records the actions then the
three replies. Each decision field gives the chosen action (0 or 1)
or abstention (-) for replies from the first, second and third
person, in that order. `Context` and `Blank` remove the names for
the two word-pair readers. A question mark indicates an unavailable
control. `extra` counts false choices on which the unfiltered word-pair
reader abstained. `surviving` requires the same wrong choice without
names. `omit` excludes one family at a time. The scorer checks the
original answers against [the earlier records](bigrams.csv).

In the weights table, `original` refers to the first 407 questions
and `present` to the stricter 358. Both count correct choices.
For `absent` the count is abstentions on 179 unrelated replies.
`Mean` gives the exact fraction with equal layout weights. `Higher`
counts layouts with a higher share on one pipeline. An abstention
does not tell us whether the reader recognized an unrelated author.
