# Identical Terminal Styling, Different Protection

_How the formatting of an event on one line changed what a local redactor did to a name on the next_

_Working draft v0.4 · December 23, 2026 · Unpublished · [Revision history](../revision/README.md#manuscript-history)_

## Abstract

We gave Leshy Desktop 0.9.2 two copies of each log with the terminal
commands still in the text. We swapped the parameters for bold and
magenta. The visible characters kept their source offsets, and tmux
captured the same text and attributes on fresh lines. With individual
fields highlighted in 96 synthetic incidents, Desktop left 85 of 139
sensitive mentions completely visible in each version. Three partial
misses became whole misses. Three whole misses gained coverage.

The same swap on JSON keys colored by jq or grep changed **no**
sensitive coverage on Desktop. We removed intact formatter commands
and tried to parse each output. Of 192 paired jq records, eleven began
to parse after the swap and two stopped. In a separate grep test,
a replacement cut through an erase command. With our test salt, the
first letter of a fake company name completed an instruction that
scrolled a preceding line.

We test three properties separately. Do the inputs display alike?
Does the redactor cover the same characters? Can a program still
use the result?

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

Here `1` requests bold or increased intensity and `35` selects magenta.
A and B have equal length. All 32 combinations of the five invoice
highlights gave the same [captured text and attributes](../transfer/display.json)
in tmux, starting on blank lines in a 640-column pane without wrapping.
Other commands can depend on parameter order. Adding commands to plain
text also changes input length and the positions of later characters.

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
For all 32 inputs we verified the Electron worker's edits and
compared its output after removing styling with the corresponding replay.

### Which stage changed the answer?

Each example fit in a single model call with 90 input tokens. Only
the token IDs at positions 10 and 13 differed, counting from zero.
This rules out a longer sequence or a different window boundary as
the explanation for this pair.

The table uses Leshy's proposal types. Both address proposals started
as model predictions labeled `location`. Scores are rounded to three
decimals. The proposed ranges can include pieces of neighboring commands.

| Input | Desktop proposals touching the name | Final treatment  |
| ----- | ----------------------------------- | ---------------- |
| AAAAA | Organization, 0.428                 | Name visible     |
| BAAAA | Address, 0.387 and 0.426            | One fake address |

Why did the organization disappear while the addresses survived?
The [recorded stages](../revision/terminal.md#inside-the-invoice)
show the organization reached the filter for weak guesses without a
strong neighbor. It needed 0.50. The second address fragment already
cleared its own threshold of 0.40. Merging extended the range over the
first word and kept the higher address score, 0.426.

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

Both inputs had a strong person score at the same model position,
0.759 on AAAAA and 0.762 on BAAAA. Desktop placed that prediction
on the `0m` of a reset after the payer.

We decoded the **same scores within each input** again, indexing only
words that emitted tokens. A and B went through the model separately.
This lookup moved the person prediction onto `35mUna Lakewell`. It
still started three characters early. Some other predictions no longer
had a corresponding end word. Leshy preserved the styling in the
final output. Both versions now gave the same text.

```text
invoice.created payer=Renner
invoice.voided payer=Renner by=Trevor Swift
```

All 32 orders now gave `Trevor Swift`. Only 26 gave the entire output
above. In two, the second `Ridgepetal Labs` remained visible even
though the first became `Renner`. In four, both event names changed
to `klein.created` and `klein.voided`. The alternate lookup stabilized
the person's name. The [complete outputs](../revision/invoices.json)
show what a test of that name alone would miss.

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

Even a large difference in whole misses can conceal something stable.
We compared one highlight around the whole log with highlights around
individual fields, using order A. Of 65 two-word person mentions,
**one** was entirely visible with block styling and **53** were
entirely visible with individual styling. Yet the very same 60 final
words were completely visible in both versions. All 52 additional
whole misses lost the protection they still had on the first word.
We checked this against the [actual desktop ranges](../revision/components.csv).
The last word is easy to score. Its meaning varies across naming
conventions.

We then switched all **technical highlights** together, keeping all
sensitive highlights in order A. Two desktop masks
changed. The invoice gained eleven covered letters and a company in
another incident gained seven. There were eleven mask changes with
the alternate lookup and seven with Nym. Under each pipeline, fixing
either proposal list across the two inputs eliminated every one of
these changes. For Nym we held predictions fixed before the policy
that selects which ones to pass on.

When we changed the sensitive highlights too, some proposals themselves
contained the changed bytes. Under the alternate lookup, even freezing
the proposal strings could leave a difference on a repeated value.
The engine can read the underlying text again. The [boundary experiments](../style-order/README.md#why-some-differences-survive-fixed-predictions)
separate that path from changes to the proposal list.

### When changing both commands hides the effect

Take the name `Łucja Wrzosiecka` in a spreadsheet import. Under the
alternate lookup, switching the technical highlights alone exposed
`Łucja`. Switching just the sensitive highlight did the same.
Switching both hid it again. A test that changed every highlight at
once would have counted this as a stable result.

We tested all four combinations. Equal results when both orders
switch can hide a change in just one intermediate setting.
We counted a reversal only if
changing the technical order gained coverage on a position in one
condition and lost coverage on **that same position** in the other.

| Technical order | Sensitive A             | Sensitive B             |
| --------------- | ----------------------- | ----------------------- |
| A               | Both words covered      | Only Wrzosiecka covered |
| B               | Only Wrzosiecka covered | Both words covered      |

When we switched all technical highlights together, we found this
reversal in three of the original 139 mentions with the alternate
lookup and none with Desktop. We then crossed eight new layouts with
twelve names, English or Polish keys, two separators and two line
orders. The alternate lookup showed reversals in 34 of 768 combinations
across seven names and four layouts. Desktop had none when we switched
the technical highlights as a group.

Two smaller tests show how easily we could miss the effect on Desktop.
In an original German log, `Alva Dornklee` appeared alongside
`EntityManager.flush()` and `OptimisticLockException`. We tried
all eight ways to style these three fields. With both technical sites
at A, Desktop covered `Alva` only when the name was at A. Switching
either technical site to B while leaving the other at A reversed that
result. Switching both to B covered `Alva` under either name setting.
`Dornklee` stayed visible throughout.

In a [targeted follow-up](../revision/terminal.md#changing-both-orders)
we selected eight incidents after inspecting the earlier results
and substituted names of the same length.
Two produced reversals on Desktop. With `Mira Westfeld` only the first
word was protected when the orders agreed. With `Wikliny Serwis` only
the first word was protected when they differed. Neither pattern
survived an additional punctuation change. Holding either prediction
list fixed while switching all technical highlights together removed
the effect in both cases. We would keep both examples as regression tests. We would
not use them to estimate the frequency of reversals in logs.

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
We configured both programs' colors. Only the three key commands changed
between A and B within each program. The [jq manual](https://jqlang.org/manual/v1.8/#colors)
describes the attribute first and the color second. We deliberately
reversed that convention in B. Neither rendering represents a survey
of default configurations.
We [specified this test](../transfer-protocol.md) before running it.

| Desktop input             | Fully covered, A or B | Whole misses, A or B | Changed masks | Clean alarms A → B |
| ------------------------- | --------------------: | -------------------: | ------------: | -----------------: |
| Plain JSON, one rendering |                   137 |                    0 |           n/a |                 74 |
| jq                        |                    38 |                   98 |             0 |            14 → 12 |
| grep                      |                    50 |                   80 |             0 |            47 → 50 |

Adding formatting and reordering its parameters answer different
questions. Desktop coverage was poor on both colored formats and
perfectly stable under this particular swap. The alternate lookup
fully covered 137 mentions for each program in both orders. Of the
other two, one was partially covered and one was entirely visible.
In plain JSON both were partially covered. Nym
changed one mask per program, gaining nine positions with jq and
losing four with grep.

**Style keys in the original logs.** This exploratory test used grep
to highlight ASCII text resembling a field name, including the `=`
or `:` that followed it. Of 96 positive inputs, 47 had no match and
three had a match touching sensitive text. We excluded both groups.
In the remaining 46 logs, one of 70 mentions changed
under desktop GLiNER. The surname in the second `Cora Vennlake` became
visible. The first occurrence already showed the full name. A newly
exposed mention need not expose a new identity.

In an earlier panel with 45 eligible mentions, desktop GLiNER changed
none, the alternate lookup changed one and Nym changed two. The
[full results](../transfer/terminal.md) include controls and excluded
groups. These screens differ in layout, escaping, selection and
proximity. We cannot use them to infer a distance threshold.

## When a fake name becomes a terminal command

All the style commands survived. But macOS grep also emits `ESC[K`,
which erases the rest of the line. Leshy's [style parser](../../../src/core/detect/terminalStyle.ts)
recognizes only styling instructions.

We compared the ordered formatter commands and checked for escape
bytes left over after removing intact commands. That flagged 32 of
192 grep records in A and 33 in B. Checking where the edits fell
found two more. In 53 of the 67 records with an edit touching a
command, the replacement began at the `K` of `ESC[K`.

Twice, the fake itself supplied another `K`. Leshy replaced `K` with
`KATHLYN`, so a parser could still read `ESC[K`, leaving `ATHLYN` in
the record. Those two edits passed the command comparison.

In one clean record the worker replaced just the `K` with the company
name `Schamberger, Yost and Rohan`. The remaining `ESC[` and the first
letter of the fake formed `ESC[S`, a [scroll instruction](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html).

For the remaining 51 records with a detached prefix, we compared
each output with a copy missing just the detached `ESC[`. We used
separate tmux panes with a known line above the record. In five
A cases and seven B cases the preceding line changed. The same
twelve changed with the current line prefilled. All twelve used
the **same** generated company name. This happened when a terminal
interpreted the result. The Leshy preview displays text.

A report from
[mise](https://github.com/jdx/mise/discussions/7789) also describes
redaction interfering with terminal styling. Here the replacement
helped form a different instruction.

We [repeated the 384 records with 32 more salts](../revision/terminal.md#the-first-letter-of-a-fake).
The ranges and types stayed fixed. Five salts produced a fake
starting with `K` at a split. None produced an initial `S` there.
We did not render the new sequences.

In a separate test, we replaced each opening-plus-erase with a reset
followed by the opening, and each reset-plus-erase with two resets.
That kept visible characters at the same offsets. The 384 input display
pairs agreed on fresh lines. On lines already filled with dots **all
384 differed**. A reset changes styling and leaves the old text to
the right in place.

No edit damaged the new controls, even in replay with the original
predictions. But a previously covered mention became a whole miss, and another
recovered nine positions. Preserving command boundaries and preserving
sensitive coverage require separate tests.

## Why not give the model plain text?

We tried it. First we captured predictions on the uncolored JSON.
Then we mapped them back to the original colored record and let Leshy
finish the job there. We also tried the reverse, mapping predictions
from the colored text to the plain record. A proposal that covered
only command bytes disappeared in that direction. On jq A, that
discarded 990 of 1,762 desktop proposals. The experiment measures
the effects of the mapping as well as the two input choices.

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

We also [parsed the results a second way](../revision/parse.csv),
retaining duplicate keys. We found none. We did find a record in
order B that passed both parsers with the expected keys and value
types. A replacement had consumed the backslash in `\n` but left the
`n` behind. Where a new line beginning `A;` should have started, the
message now read `…5954nA;`. Checking that a program can read the
record says little about whether it can still interpret the message.

The plain-input experiment recovered at least some coverage on
all 98 whole misses in the first row. It also introduced 61 clean
alarms and cleared one. It left the conjunction `i` visible in the
company name `Luneta i Kłos`. Our metric counts that letter even
though it tells a reader little on its own.

Using plain-input predictions fixed **all thirteen** original parse
failures in jq A and **all four** in B. It broke three previously
valid records in each order, the same three both times. In one, a
replacement consumed the `n` in an escaped newline, leaving a backslash
in front of a fake name. Two other records still parsed but acquired
a key called `bridget` in place of `retry`.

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
5. **Check the source and the consumer.** Flag edits that cut through
   commands even if a fake recreates the missing byte. Parse the result
   and check that the decoded message retains its intended structure.

The method follows the behavioral testing approach of
[Ribeiro et al. (2020)](https://aclanthology.org/2020.acl-main.442/).
[Luoma and Pyysalo (2020)](https://aclanthology.org/2020.coling-main.78/)
showed the value of context across sentences for named entity recognition.
[Lin et al. (2021)](https://aclanthology.org/2021.emnlp-main.302/)
tested robustness by changing entities and surrounding language.
[Yu et al. (2023)](https://arxiv.org/abs/2308.07937) tested whether
recognizers treat the same entities consistently in similar contexts.
[Boucher et al. (2022)](https://arxiv.org/abs/2106.09898) showed that
visually imperceptible encoding changes can affect language models.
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
[Program runs, interventions and desktop verification](../transfer/README.md) ·
[Traces, replications and consumer checks](../revision/terminal.md)
