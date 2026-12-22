# Identical Terminal Styling, Different Protection

_How the formatting of an event on one line changed what a local redactor did to a name on the next_

_Working draft v0.2 · December 22, 2026 · Unpublished_

## Abstract

We swapped the order of two terminal formatting parameters while
keeping the displayed text, attributes and source offsets fixed.
When we highlighted individual fields in 96 synthetic incidents,
Leshy Desktop left 85 of 139 sensitive mentions completely visible
in each version. Three partially covered mentions became fully
visible. Three previously visible mentions gained coverage. Changing
only the formatting on technical terms improved coverage on two
sensitive mentions elsewhere.

The same swap on JSON keys colored by jq or grep changed **no**
sensitive coverage in the desktop pipeline. Yet it changed which
records parsed as JSON. In a separate check, a replacement completed
a terminal command that scrolled a preceding line. We trace these
effects through model predictions, source offsets and the programs
that interpret the output. How often these failures occur in real
logs remains unknown.

## A name becomes a street address

Here is a synthetic invoice log. Imagine the two event names, both
copies of the payer and the person's name in bold magenta.

```text
invoice.created payer=Ridgepetal Labs
invoice.voided payer=Ridgepetal Labs by=Una Lakewell
```

We gave that log to Leshy Desktop, a tool that replaces sensitive
information in debugging text with invented values. It returned the
log unchanged. We swapped the order of two formatting parameters on
`invoice.created`. The terminal showed the same log. The second line
of the input was still identical down to the last byte.

This time Leshy returned the following text, shown here without color.

```text
invoice.created payer=Ridgepetal Labs
invoice.voided payer=Ridgepetal Labs by=23635 Schaden-Bradtke Avenue, Fort Tinaland, SD 95157
```

A coverage test would credit Leshy for hiding every letter of Una's
name. A developer investigating who voided the invoice would have good
reason to wonder why the event recorded a postal address. The payer
remained visible both times.

This example raises three questions. How could a change on the first
line reach the second? Would it happen if a program chose what to
highlight? And what would we have missed by checking only how many
names the software hid?

## What we varied

A terminal receives instructions interleaved with text. In the following
notation `ESC` stands for a single escape character. Both opening
commands set the same two independent [display attributes](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html).
The final command resets them.

```text
A    ESC[1;35minvoice.createdESC[0m
B    ESC[35;1minvoice.createdESC[0m
```

The `1` requests bold and `35` selects magenta. A and B have equal
length. Every visible character occupies the same source position.
We compared the text and attributes captured from [tmux panes](../transfer/display.json)
and verified that all 32 ways of styling the five invoice fields gave
the same display. That check covers one emulator with room for the
whole line. It need not hold for arbitrary terminal commands.

This distinction matters when a log reaches a redactor. Copying
rendered text can leave the color commands behind. Capturing a
program's colorized output can preserve them. Our experiment applies
only when the instructions reach Leshy as part of the input.

We used the GLiNER X-Small pipeline in Leshy Desktop 0.9.2. The model
proposes ranges and types such as person or address. Leshy combines
these proposals with rules and evidence from other occurrences,
resolves overlaps and generates replacements. We recorded the
proposals and the final output separately. We also tested a change
to the way GLiNER's scores are mapped back to the source, and an
experimental Nym Small pipeline that shares Leshy's downstream code.

For each annotated mention we recorded which letters and numbers fell
inside replacements. We call this sequence its **coverage mask**.
A whole miss leaves every identifying position visible. A partial
replacement can still reveal a surname. Even full coverage says
nothing about the type of fake, whether the same person is visible
elsewhere or what a reader could infer.

## One invoice, all 32 orders

We picked this invoice after seeing the effect in the [benchmark
fixtures](../../../scripts/edition2/panel/fixtures/b.json). It is a useful
case to take apart precisely because the five choices are small enough
to enumerate. Each letter below selects an opening command, in reading
order. Changing only the first turns `AAAAA` into `BAAAA`.

![All sixteen A-first invoices left the name visible. Of the sixteen B-first invoices, four left it visible, four replaced it with an address and eight split it between an organization and an address.](invoice-orders.svg)

_Figure 1. Read the same cell in each panel to change just the first
event. The top left cells are the two examples above. The
[underlying table](../transfer/invoice.csv) includes both lookups._

For this invoice, starting with B was necessary for the desktop pipeline
to cover the name. It was insufficient in four of the sixteen cases.
**None of the twelve successful masks came from a person replacement.**
We checked all 32 results against the actual Electron worker.

### Which stage changed the answer?

Each example fit in a single model call with 90 input tokens. Only
the token IDs at positions 10 and 13 differed, counting from zero.
This rules out a longer sequence or a different window boundary as
the explanation for this pair.

Here are the model proposals that touched the name. We rounded scores
to three decimals. The proposed ranges can include pieces of the
neighboring commands.

| Input | Desktop proposals touching the name | Final treatment  |
| ----- | ----------------------------------- | ---------------- |
| AAAAA | Organization, 0.428                 | Name visible     |
| BAAAA | Address, 0.387 and 0.426            | One fake address |

We replayed the proposal list from each of the 32 inputs on the same
all-A text. The name's coverage always followed the proposal list.
Then we returned to each input and kept only the proposals touching
the name. The same masks appeared again. Removing those proposals
instead left the name entirely visible in every case. The results
localize the dependency to the predictions near the name. They do
not identify a particular operation inside the model.

### Why did we get a different type?

There is a second problem in this example. The GLiNER adapter records
a word position for the escape character. The tokenizer emits no
tokens for that word. When the decoder looks up a position in the
complete list, it can read the wrong part of the source. We described
the [word lookup and its regressions](../coordinates/README.md) in a
separate experiment.

We decoded each input a second time, indexing only words that emitted
tokens. For this comparison we reused the **same scores within each
input**. A and B still had their own scores. The revised lookup produced
a person proposal with score 0.759 on AAAAA and 0.762 on BAAAA.
Even these proposals started three characters early, on the `35m`
at the end of the opening command. Leshy preserved the styling in
the final output. Both versions now gave the same text.

```text
invoice.created payer=Renner
invoice.voided payer=Renner by=Trevor Swift
```

All 32 orders now yielded a person replacement. This explains why
relying on a single striking example would be risky. The alternate
lookup stabilized this invoice. On the full panel, more mentions
changed coverage under that lookup than under the original one.

## The totals hid changes in both directions

The [primary comparison](../style-order-protocol.md) used 96 synthetic
incidents from Leshy's public benchmark and 96 matched clean examples.
We highlighted individual marked values, including technical terms.
We then reordered the parameters on every highlight. We scored 139
unambiguous sensitive mentions. A clean alarm means that any part of
a clean example changed.

| Pipeline                | Mentions whose masks changed | Incidents affected | Whole misses A → B | New misses / recoveries | Clean alarms A → B |
| ----------------------- | ---------------------------: | -----------------: | -----------------: | ----------------------: | -----------------: |
| Desktop GLiNER          |                            6 |                  5 |            85 → 85 |                   3 / 3 |            50 → 50 |
| Alternate GLiNER lookup |                            9 |                  7 |              3 → 2 |                   1 / 2 |            51 → 52 |
| Experimental Nym        |                           16 |                 13 |            21 → 23 |                   2 / 0 |              1 → 1 |

The desktop missed 85 mentions completely in each version. All
three new whole misses had been partial misses. Two were copies
of the same company in [one incident](../../../scripts/edition2/panel/fixtures/a.json)
(`a23`). Of the three recoveries, two reached full coverage and one
reached partial coverage. All 40 initially fully covered mentions
remained fully covered. Six clean examples acquired an alarm and
six lost one.
Counting whole misses and alarms alone would have suggested that
nothing happened.

We then changed just the commands on **technical terms**, leaving
the sensitive values and their styling untouched. Two desktop masks
changed. The invoice gained eleven covered letters and a company in
another incident gained seven. There were eleven mask changes with
the alternate lookup and seven with Nym. Under each pipeline, fixing
either proposal list across the two inputs eliminated every one of
these changes.

That last result depends on the intervention. When we changed all
commands, some proposals themselves contained the changed bytes.
For the alternate lookup, even fixed proposals produced a different
mask on a repeated value. The same range could supply different text
to the code that looks for repeats. The [boundary experiments](../style-order/README.md#why-some-differences-survive-fixed-predictions)
separate that path from changes to the proposal list.

## Letting programs choose the highlights

Our benchmark generator used the annotations to choose what to
highlight. We tried three ways to choose the highlights without
those annotations.

**Color the whole block.** Swapping the opening command on the entire
incident changed none of the 139 masks in any of the three pipelines
at their default thresholds.
We also placed a second styling instruction after the last visible
character, just before the reset. Reordering only that trailing command
again changed no sensitive mask at the defaults. Yet desktop GLiNER
changed the text of [31 outputs](../style-order/README.md#the-command-after-the-last-visible-character)
after stripping the styling, adding five clean alarms and clearing one.

**Style JSON keys.** We put each message into one compact JSON record
with three keys and asked jq and macOS grep to produce colored output.
Only the three key commands changed between A and B within each program.
We [specified this test](../transfer-protocol.md) before running it.

| Desktop input             | Fully covered, A or B | Whole misses, A or B | Changed masks | Clean alarms A → B |
| ------------------------- | --------------------: | -------------------: | ------------: | -----------------: |
| Plain JSON, one rendering |                   137 |                    0 |           n/a |                 74 |
| jq                        |                    38 |                   98 |             0 |            14 → 12 |
| grep                      |                    50 |                   80 |             0 |            47 → 50 |

Adding formatting and reordering its parameters answer different
questions. Desktop coverage was poor on both colored formats and
perfectly stable under this particular swap. The alternate lookup
fully covered 137 mentions for each program in both orders. Nym
changed one mask per program, gaining nine positions with jq and
losing four with grep.

**Style keys in the original logs.** This exploratory test used grep
to highlight words followed by `=` or `:`. Some matches overlapped
sensitive text. We set these aside along with inputs that had no
matches. In 46 remaining positive logs, one of 70 mentions changed
under desktop GLiNER. The surname in the second `Cora Vennlake` became
visible. The first occurrence already showed the full name. A newly
exposed mention need not expose a new identity.

In an earlier panel with 45 eligible mentions, desktop GLiNER changed
none, the alternate lookup changed one and Nym changed two. The
[full results](../transfer/terminal.md) include controls and excluded
groups. These screens differ in layout, escaping, selection and
proximity. We cannot use them to infer a distance threshold.

## An output check we almost missed

The style commands survived every desktop grep test. When we checked
all terminal instructions, 32 of 192 outputs in A and 33 in B had
damaged commands. macOS grep also emits `ESC[K`, which erases the rest
of the line. Leshy's [style parser](../../../src/core/detect/terminalStyle.ts)
deliberately recognizes only styling instructions.

In one clean record the worker replaced just the `K` with the company
name `Schamberger, Yost and Rohan`. The remaining `ESC[` and the first
letter of the fake formed `ESC[S`, a [scroll instruction](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html).

We checked each output with an incomplete command in a fresh tmux
pane, with a known line above it. For comparison, we removed just
the detached command prefix from a second copy. In five A cases and
seven B cases the preceding line changed. This happened when we
interpreted the result in a terminal. The Leshy preview displays text.
The particular fakes depend on the salt.

We also tried replacing the erases with carefully placed resets of
the same length. On these fresh single lines the input displays still
agreed. Control damage disappeared, even with the original predictions.
But a previously covered mention became a whole miss, and another
recovered nine positions. Preserving command boundaries and preserving
sensitive coverage require separate tests.

## Why not give the model plain text?

We tried it. First we captured predictions on the uncolored JSON.
Then we mapped them back to the original colored record and let Leshy
finish the job there. We also tried the reverse, mapping predictions
from the colored text to the plain record. A proposal that covered
only command bytes disappeared in that direction.

On these records, every sensitive coverage mask followed the input
the model had seen. The rest of the output told a different story.

| Desktop GLiNER on jq, order A              | Fully covered / 139 | Clean alarms / 96 | Invalid JSON / 192 |
| ------------------------------------------ | ------------------: | ----------------: | -----------------: |
| Colored throughout                         |                  38 |                14 |                 13 |
| Model reads plain, engine receives colored |                 137 |                74 |                  3 |
| Model reads colored, engine receives plain |                  38 |                10 |                  0 |
| Plain throughout                           |                 137 |                74 |                  0 |

We removed intact formatter commands before parsing each output.
Even without changing which letters Leshy covered, swapping A for B
in the original desktop pipeline made eleven jq records start parsing
and two stop parsing. A test of coverage alone would have missed all
thirteen changes.

The plain-input experiment recovered at least some coverage on
all 98 whole misses in the first row. It also introduced 61 clean
alarms and cleared one. It left the conjunction `i` visible in the
company name `Luneta i Kłos`. Our metric counts that letter even
though it tells a reader little on its own.

Three projected jq records still failed to parse. In one, a replacement
consumed the `n` in an escaped newline, leaving a backslash in front
of a fake name. Two more records parsed successfully but had a new
key called `bridget` in place of `retry`.

The message in both mentioned `Retry Queue`, which became `Bridget Hintz`.
We [withheld that one match](../transfer/record-example.json) from
the code that looks for repeats. The key went back to `retry` and
the message stayed exactly the same. In the corresponding grep
records the key stayed intact either way. This happened in our
experimental projection. We would reject it as a general fix on these
results. The [full comparison](../transfer/terminal.md#what-if-only-the-model-reads-plain-json)
includes both orders, programs and other pipelines.

## What to test in a redactor

1. **Keep the raw input alongside its expected display in synthetic
   fixtures.** Include real formatter output. Specify which instructions
   are equivalent in the tested starting state. Equal strings after
   stripping escapes tell you little about cursor movement.
2. **Compare individual positions in both directions.** Report whole
   misses, partial losses and clean edits. Check replacement types too.
   A postal address earned full coverage on our opening example.
3. **Replay the same predictions on both texts.** Check the substrings
   under those predictions. A model change and a downstream string
   change can coexist.
4. **Test a proposed normalization as a new pipeline.** Verify the
   mapping back to raw offsets, the exact commands that survived and
   the final replacements. Removing every escape can change both
   context and input length.

The method follows the behavioral testing approach of
[Ribeiro et al. (2020)](https://aclanthology.org/2020.acl-main.442/).
[Luoma and Pyysalo (2020)](https://aclanthology.org/2020.coling-main.78/)
showed the value of context across sentences for named entity recognition.
[Lin et al. (2021)](https://aclanthology.org/2021.emnlp-main.302/)
tested robustness by changing entities and surrounding language.
Here the formatting changes leave the displayed words themselves fixed.
We follow the result through source coordinates, repeat detection and
replacement, all the way to a terminal interpreting the output.

These are reused synthetic incidents on one Mac, with one application
and shared downstream code. The invoice is one selected incident.
Neither its permutations nor our multiple renderings are independent
samples of user logs. We have established that the effect can occur
and located several paths through the software. We do not know how
often users paste these sequences or encounter the resulting mistakes.

[Original paired results and reproduction](../style-order/README.md) ·
[Program runs, interventions and desktop verification](../transfer/README.md)
