# From model scores to terminal output

[Manuscript](../drafts/terminal-styling.md) · [Study plan](plan.md) · [Reproduction](README.md)

December 23, 2026. We distinguished adding color from swapping two
equal-length parameters inside existing highlights. Desktop uses the
original GLiNER word lookup. The alternate lookup indexes only words
which produced tokens. Within an input both lookups decode the same
score tensor. Changing the input runs inference again.

## Inside the invoice

[decode.json](decode.json) contains 33 single-call traces, four each
for `a01`, `a11`, `a31`, `b10`, `b20`, `b21`, `b25` and `c16`,
plus `b21` with the first technical highlight switched alone.
Each call covered the entire input. We repeated the recorded call and
checked the paired result, including the tensor digests.

Read `j` as 0 for AA, 1 for BA, 2 for AB and 3 for BB, with technical
order first. On `b21`, 0 and 4 are the opening pair AAAAA and BAAAA
in reading order. Both used 90 input IDs. IDs 333 and 2307 exchanged
positions 10 and 13. The attention and word masks agreed. Ten of 53
word entries had no pieces. For each word we retain its source bounds
and piece IDs, not individual character boundaries inside a piece.

The candidate array uses the field order in `candidateFields`. It
retains cells scoring at least 0.20 with source bounds in the original
lookup. A null alternative means that the shorter word table has no
such end position. Chosen flags compare the decoder outputs, before
the per-detector and resolver filters. The tensor hashes cover all
cells, including those omitted here. The original source offsets are
zero-based UTF-16 indices, with the end excluded.

| Instruction order | Predictions near the name                    | After merging neighbors | After weak-guess filtering and settlement |
| ----------------- | -------------------------------------------- | ----------------------- | ----------------------------------------- |
| AAAAA             | Organization [125,142) and address [143,145) | Separate                | Neither survives                          |
| BAAAA             | Addresses [126,132), [133,142), [143,145)    | [126,142) and [143,145) | [126,142) survives                        |

`adjacent` records the state just after merging, `merged` just after
[weak-guess filtering](../../../src/core/detect/semanticNoise.ts).
`settled` precedes repeat discovery. The last address hypothesis
covers `0m` in a reset. The organization (0.428) lacked a qualifying
neighbor or legal form. The longer merged address (0.426) cleared its
own 0.40 threshold. The surviving raw range still includes command
characters. The final output is a separate observation.

For the alternate lookup `35mUna Lakewell` was already a person
at 0.759 and 0.762. Both outputs use `Trevor Swift`. The [complete
invoice experiment](../transfer/invoice.csv) crosses proposals and
inputs and covers all 32 opening orders. We regenerated [the six
distinct outputs](invoices.json) and verified every proposal digest
and unstyled output digest under both lookups. Each edit gives the
source start, end, type and fake. We cannot identify a causal operation
inside the neural network from these traces.

| Lookup    | First example | Orders | What changed                                  |
| --------- | ------------- | -----: | --------------------------------------------- |
| Desktop   | AAAAA         |     20 | No replacement                                |
| Desktop   | BAAAA         |      4 | Person replaced with one address              |
| Desktop   | BAAAB         |      8 | Person replaced with a company and an address |
| Alternate | AAAAA         |     26 | Both payer mentions and the person replaced   |
| Alternate | ABBAB         |      2 | Second payer visible                          |
| Alternate | BABBA         |      4 | Both event prefixes changed to `klein`        |

## What moved under the same total?

Each character in a [mask](old-masks.csv) stands for one annotated
letter or number. In the original pipeline the following six mentions
changed when every opening switched from A to B. The subscripts here
are zero-based indices among scored mentions within the incident.

| Source | Covered positions A | Covered positions B | Total |
| ------ | ------------------: | ------------------: | ----: |
| a13, 1 |                   0 |                  22 |    22 |
| a23, 0 |                  14 |                   0 |    15 |
| a23, 1 |                  14 |                   0 |    15 |
| a31, 0 |                   0 |                   7 |    13 |
| b21, 2 |                   0 |                  11 |    11 |
| b30, 0 |                   9 |                   0 |    11 |

We also compared **adding** styling to two-word person mentions.
[components.csv](components.csv) lists every overlapping replacement
range, annotation bounds and final component start from the Electron
worker. Match by annotation ID across views. All 65 names were fully
covered in plain text. The block view had five full, 59 partial and
one whole miss. The individual view had five full, seven partial and
53 whole misses. The 52 new whole misses were previously partial.
The same five last words remained fully covered and the same 60
remained entirely visible. The final word is a positional measure.
We did not infer family relationships or name order.

## Changing both orders

For each mention compute the change from AA to BA and from AB to BB.
A reversal requires opposite nonzero changes **at the same position**.
A hidden change requires identical AA and BB masks and at least one
different intermediate mask. Neither definition is a substitute for
the other. The four settings are in [old](old-masks.csv),
[new](new-masks.csv) and [substituted](substitutions-masks.csv) order
tables. Each row represents a mention under one lookup.

| Panel and lookup              | Mentions | Any difference | Reversal | Equal diagonals hiding a change |
| ----------------------------- | -------: | -------------: | -------: | ------------------------------: |
| Original incidents, desktop   |      139 |              7 |        0 |                               1 |
| Original incidents, alternate |      139 |             18 |        3 |                               9 |
| New combinations, desktop     |      768 |              5 |        0 |                               3 |
| New combinations, alternate   |      768 |             75 |       34 |                              60 |

The alternate reversals in `a11`, `b20` and `c16` involved five,
four and ten prefix positions respectively, two people and one
organization. In the new suite, eight layouts crossed twelve names,
English or Polish field names, two separators and both field orders.
The 34 reversals involve 194 positions across seven names and four
layouts. Layouts 2, 3, 5 and 6 account for 2, 22, 7 and 3 reversals.
Neither the layouts nor the names represent a random sample. The
author knew the original three examples. These are structured
replications, with no inference about language or population frequency.

Field order had a separate effect. In a retrospective comparison
using Desktop with both highlights at A, we matched each technical-first
input to the person-first version with the same layout, name, key
language and separator. Of 384 pairs, 336 went from a whole miss to
covering only the first word. The other 48 retained full coverage.
Every final-word mask stayed identical. Moving a field also changes
its position and surrounding text. These pairs do not separate those
causes or establish that a particular ordering is generally safer.

The other traced cases help distinguish these patterns. Both `a01`
mentions stayed fully covered in all four alternate cells. In `a31`
the company gained coverage when the technical order changed on
either background. In `b25` the person was visible only in BA.
That is a hidden change without a reversal.

We then varied names and punctuation in eight selected incidents
after seeing both panels. Each has a same-length substitution, a
punctuation change and both together, giving 24 inputs and 39 mentions
before the style variants. Only the punctuation-only version of `a11`
retained a reversal among the original three examples. Changing the
name alone in `b10` or `a31` produced a reversal under **both**
lookups. Neither survived the additional punctuation change. Equal
source length need not preserve token count across substitutions.

The [single-site](old-sites.csv) and [substitution](substitutions-sites.csv)
tables switch one technical site with all other technical sites at A.
For `b10` we can enumerate the full response. Here the two letters in
the first column correspond to the API call and exception class.
Entries count the desktop-protected letters of `Alva Dornklee`.

| Technical sites | Name A | Name B |
| --------------- | -----: | -----: |
| AA              |      4 |      0 |
| BA              |      0 |      4 |
| AB              |      0 |      4 |
| BB              |      4 |      4 |

For the [original](old-edges.csv), [new](new-edges.csv) and
[substitution](substitutions-edges.csv) panels, replay each prediction
list on both ends of each of the four group comparisons. In one
replay, take the evidence text at those ranges from the new input.
In the other, retain the original proposal strings too. On every
technical comparison the mask stayed with the prediction list.
On sensitive comparisons six directed original-panel rows under the
alternate lookup changed with the list held fixed, covering `a23`,
`a24` and `c22`. One substituted row did too. Freezing the proposal
strings made no further difference. The engine can read the input
again. These interventions isolate a stage, without identifying every
subsequent read.

## The first letter of a fake

We [replayed](salts.csv) all 384 grep records using the original
research salt and 32 more fixed in [the extension](plan.md).
The source ranges and replacement types stayed identical across all
12,672 results. In each batch, 67 outputs came from replacements that
overlapped at least one instruction. In 53, a replacement started on
the `K` of `ESC[K`. The remaining 14 also touched commands but did not
start at that boundary. The first generated character determines what
follows the remaining prefix. `point` records its decimal code point.
The fake and result columns store digests.

| Replaced text and type | Records per salt | Distinct new fakes | New salts with initial K | New salts with initial S |
| ---------------------- | ---------------: | -----------------: | -----------------------: | -----------------------: |
| K, organization        |               12 |                 32 |                        4 |                        0 |
| K, person              |                2 |                 31 |                        1 |                        0 |
| K, address             |               14 |                 32 |                        0 |                        0 |
| Kfalse, address        |               25 |                 32 |                        0 |                        0 |

Under the original salt 12 scroll examples shared one fake. Two records
with `KATHLYN` passed the output command check. Under additional salts
50 record and salt pairs passed it despite the split, across five salts.
We did not execute those generated sequences. Absence of `S` does not
imply that other prefixes have no effect.

[state.json](state.json) contains tmux 3.8a captures and hashes. The
probe accepts the archived worker results by digest and restricts
detached sequences to the three known forms. Each of the 51 detached
prefixes gets a separate pane with a sentinel line above it. For the
comparator remove just the detached `ESC[`. Test on a fresh line and
on 480 dots followed by carriage return, with 640 columns. In both
conditions the current line differed in all 51 pairs and the sentinel
changed in the same twelve. The separate erase versus reset control
uses intact inputs. It agreed in all 384 pairs on empty lines and
none on occupied lines. This comparison includes attributes. We also
checked the input display of all 3,814 order variants in grouped
captures on blank lines, including the single-site tests.

One pair illustrates why we checked the actual display. On the positive
`a14` grep record, both orders covered all 26 marked positions, failed
JSON parsing and failed the command check. Yet only B changed the
preceding line relative to its own prefix-removed control. The suffix
following the detached prefix was `975 K` in A and `S` in B. See
indices 26 and 218 in the [pane records](state.json).

## Can software read the message?

[parse.csv](parse.csv) checks Node and Python after stripping the
known formatter commands. Python preserves duplicate keys. Both
decoders agreed on syntax and the expected three ordered fields,
including the constant level, Boolean retry flag and string message.
No duplicate keys appeared. We checked the unchanged source gaps
against output offsets and counted edits cutting through a JSON
escape. These are necessary checks for this fixture, not a proof
that the decoded message is correct.

Each row below represents 384 records across both orders. The first
letter selects plain or emitted input for inference, the second for
the resolver. The plain reference is repeated across orders.

| Program and arm | Invalid | Valid with altered structure | Records splitting escapes |
| --------------- | ------: | ---------------------------: | ------------------------: |
| jq ee           |      17 |                            5 |                         5 |
| jq pe           |       6 |                            4 |                         6 |
| grep ee         |      67 |                            0 |                         0 |
| grep pe         |       0 |                            0 |                         0 |

Both programs had zeros on all three measures for pp and ep.
Pairing jq records by incident, side and order gives the following
transitions from ee to pe under Desktop.

| Order | Both parse | Fixed | Newly invalid | Both invalid |
| ----- | ---------: | ----: | ------------: | -----------: |
| A     |        176 |    13 |             3 |            0 |
| B     |        185 |     4 |             3 |            0 |

The new failures are the positive `a19` and both sides of `c21` in
each order. Both `c17` records still parsed with an altered key.
This comparison holds styling order fixed and changes what the
model reads. The separate A-to-B comparison keeps the pipeline fixed.

All six invalid projected jq records split an escape. Of the five
splits with jq throughout, four failed parsing. Order B of `a22`,
index 234, passed both structure checks. Its first newline lost the
backslash. [Escaped examples](consumer-examples.json) include the
input, output, source and output ranges, instruction ledger and masks.
The decoded content outside the intended **meaning** of each edit
has no general oracle here. In particular a replacement can consume
an entire escape without splitting one.
