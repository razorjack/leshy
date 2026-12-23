# Which parts of a correction survive replay?

[Manuscript](../drafts/false-positives.md) · [Study plan](plan.md) · [Reproduction](README.md)

December 23, 2026. All trials use synthetic debugging examples.
The interventions below run in the study process. Desktop still uses
value-wide Keep. An observation about a replacement is a statement
about text, not a judgment about what a reviewer should disclose.

## Restoring a reference versus restoring its line

We repeated [the matched analysis](../transfer/corrections.md#matching-deletion-to-keep).
The [test](../../../tests/research-transfer.test.ts) joins the rendered
input to the two intervention tables by source, spelling, order, exact
bounds and baseline mask. Both actions were available on 152 previously
protected joined or last-word references. They agreed on the eleven
binary losses. Two last-word losses when deleting `Fox` alone in
`ops16` had no comparable full-label Keep action.

For all 347 eligible Keep requests we checked the original hashes,
then exchanged the settled evidence overlapping the selection at
the call to repeat detection. Replacing either list with itself
preserved the entire result in all 694 runs. In [lines.csv](lines.csv),
`off` and `on` are hashes of the other line without and with Keep.
`withheld` uses Keep's local evidence with Keep off. `supplied` gives
the evidence back with Keep on. `sameOff` and `sameOn` compare the
interventions to the corresponding unmodified **whole results**.
They are separate from the self-exchange assertions.

- For all 255 nonidentical spellings, `withheld` matched `on` and
  `supplied` matched `off` on the other line. In eleven, the annotated
  reference lost all coverage. In one further trial (610) the line
  changed without a change to the reference. The other 243 were stable.
- The [examples](exchange-examples.json) include `Will Call` (18),
  `Ivy Bridge` (260) and both orders of `Summer Lane` (640, 641).
  In 610, `AugustFreitag` remained `Myra` while the second occurrence
  of the last word, `Freitag`, changed from `Pfeffer` to `Mayer`.
  This corrects our earlier claim of 244 unchanged lines.
- Withhold the first settled match disjoint from both annotated
  ranges. Of 124 trials with such a match, none changed the reference
  mask. Three changed the line elsewhere, all from `data12` (688, 692,
  694). Disjoint source offsets do not imply unrelated content.
- Reinstating evidence under Keep did not hide any of the 92 exact
  references. Their literal value was still exempt.

## When less evidence helps

The [four Newmean gains](gains.json) come from two cases. Each row
holds the input, ordered proposals, deleted index, both outputs and
settled matches. With the proposal deleted, we restored the original
evidence at repeat discovery. Conversely, with all proposals present,
we supplied the shorter evidence. Each exchange reproduced the opposite
reference mask. Simply dropping the old evidence did not recover any
letters. Reinserting the proposal at its original index restored each
full result hash.

All four gains occurred outside the 171 Newmean trials with at least
one previously covered position. Of 211 deletions, 47 could gain
coverage. Seven of those could also lose it. Count gains and losses
separately in the [deletion rows](../transfer/deletions.csv). Filtering
for possible losses first would exclude every observed gain.

| Row | Removed proposal text | Old match              | New match    | Other line, letters covered |
| --: | --------------------- | ---------------------- | ------------ | --------------------------: |
| 112 | `y`                   | `y Day`                | `Day`        |                  0 → 3 of 6 |
| 116 | `May`                 | `May Day`              | `Day`        |                  0 → 3 of 3 |
| 720 | `etiqueta «`          | `etiqueta «Luz Verde»` | `Luz Verde»` |                  0 → 8 of 8 |
| 722 | `etiqueta «`          | `etiqueta «Luz Verde»` | `Luz Verde»` |                  0 → 8 of 8 |

## An automatic rule and its counterpart

Pair [selector trials](../transfer/selectors.csv) by model, selector,
source, spelling and order. A repair restores at least one technical
letter or digit. Harm exposes at least one previously replaced letter
or digit in the corresponding personal use. This counts local effects.

| Quotation rule, 384 pairs each | Both | Repair alone | Harm alone | Neither |
| ------------------------------ | ---: | -----------: | ---------: | ------: |
| Desktop                        |  151 |            0 |          1 |     232 |
| Newmean                        |  103 |            0 |         22 |     259 |
| Nym                            |  138 |            0 |         13 |     233 |

The rule found no quoted region in 232 pairs for each pipeline. The
narrow rule matched eight technical views from one case and zero
personal views. These deliberately conflicting uses demonstrate why
a high count of untouched examples alone is weak evidence of safety.

## What exactly did the reviewer authorize?

[scopes.csv](scopes.csv) compares 1,333 possible actions in the public
panel with 347 eligible collision actions. Count marked letters and
digits previously inside a replacement that are now outside every
replacement. Count them inside the selected ranges and elsewhere
separately. On the collision panel score the reference, on the public
panel score every unambiguous sensitive mention. Totals include
repeated views and possible actions on the same input. They are not
unique people, incidents or observed clicks.

| Public actions                   | Incomplete actions | Positions lost inside | Positions lost outside | Actions changing other edits |
| -------------------------------- | -----------------: | --------------------: | ---------------------: | ---------------------------: |
| Keep                             |                 18 |                 9,809 |                     20 |                           37 |
| Keep plus early range protection |                  0 |                 9,891 |                     20 |                           40 |
| Keep plus final equality check   |                  0 |                 9,891 |                     20 |                           37 |
| Suppress the final group         |                  0 |                 9,891 |                      0 |                            0 |
| Suppress one final occurrence    |                  0 |                 9,074 |                      0 |                            0 |

An incomplete request still has a replacement overlapping its selection.
Other edits compare source bounds, type and fake outside the selected
group, including partially overlapping edits. The group consists of
original replacements whose exact source text equals the selection.
For a single occurrence we took the recorded representative of each
group, not every possible occurrence. Four requests account for the
82 extra directly restored positions when the final equality check
is forced on. They all fall inside the exact-value groups. A more
complete correction can therefore release more sensitive text even
when the count of losses elsewhere stays unchanged. The 20 outside positions are
two views of `c22`. Neither was a correction confined to a technical term.

On collision inputs Keep, early protection and the final equality
check each lost 851 positions inside the group (92 requests) and 87
outside (eleven). Suppressing the final group lost 851 inside and
none outside. Suppressing one lost neither. These last two arms omit
Keep entirely and remove only the indicated final spans before
generation. The [previous group test](../transfer/corrections.md#can-the-app-keep-the-selected-text)
also found 15 longer replacements containing the selected value.
Late group removal left their bounds alone.

## The trailing reset

The [hook](../../../scripts/studies/revision/equality.ts) lets us
switch the final equality check off or on independently of styling.
The desktop pipeline normally applies this check only on its styled
path. [filter.csv](filter.csv) uses 1 for a selection still overlapped
by a replacement. Match all baseline replacement ranges and all
selected ranges exactly before comparing the appended reset `ESC[0m`
with the original. This holds positions fixed, not necessarily
proposal types, scores, replacement text or output offsets.

| Input                     | Matched requests | Of the original 18 failures | Still incomplete normally | Check off, all matched | Check on, all matched |
| ------------------------- | ---------------: | --------------------------: | ------------------------: | ---------------------: | --------------------: |
| Original                  |            1,333 |                          18 |                        18 |                    109 |                     0 |
| Reset, original proposals |            1,331 |                          17 |                         0 |                    108 |                     0 |
| Reset, fresh proposals    |            1,083 |                          12 |                         0 |                     62 |                     0 |

With fixed proposals the two exclusions were both on `a31`.
Fresh inference excluded 250 requests, including six original failures.
Among the matched original failures, forcing the check off brought back
17 of 17 failures with fixed proposals and eleven of twelve with fresh
ones. The fresh `a30` correction also worked with the check off.
The check explains the fixed-list contrast. It cannot explain every
success after inference changes. The [examples](filter-examples.json)
include both matched and excluded comparisons. The desktop worker
verified the uncorrected reset baselines. Forcing a branch is a Node
experiment.

## What the two panels missed

In both sets, both late interventions produced exactly the same output as
splicing the selected original substrings into a fixed copy of the
already generated text, from right to left. That identity fails on
[deliberately colliding names](collision.json). The [generator](../../../src/core/engine.ts)
collects original values from the remaining replacement spans before it
generates fakes. A value removed from that set is available again.

With two test salts, pick the fake for `first_name=River` in isolation
as the second original. Both Keep and late removal then display the
same value twice. The output splice retains distinct values. The
unrelated `Meadow` controls did not duplicate the names. This is an
adaptive example selected using the generator. An earlier attempt with
an email did not reliably produce two eligible replacements.

In two temporary profiles we [tested both controls](../../../e2e/revision-collision.ts)
on the app's own adaptive pair. Both changed the first fake to the
kept name in each profile. The [result](ui.json) records equality
checks only, identical on the two runs. The copied text reached a mock
clipboard and undo restored the previous output. Each trial used one
revision without intervening edits.
We did not test stale selections, user comprehension or the frequency
of accidental collisions. A literal output splice alone is not an
implementation of a correction with updated offsets and export state.
