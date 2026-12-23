# Which terminal effects transfer to program output?

[Protocol](../transfer-protocol.md) · [Earlier order comparisons](../style-order/README.md) · [Reproduction and worker checks](README.md)

A means `ESC[1;35m` and B means `ESC[35;1m`. Both request bold magenta.
Each position in a mask represents one annotated Unicode letter or
number in the source. A one means a replacement covered it. A changed
mask counts once per mention, even if some letters were already visible.
A whole miss has no ones. We check the positions, types and output text
separately. A clean alarm is any edit to a negative partner.

## Key styling on compact JSON

We [serialized](../../../scripts/studies/transfer/programs.ts) each
of 96 Edition 2 incidents and 96 clean partners as a single record.
The keys are `level`, `message` and `retry`. The middle string holds
the complete message, including escaped quotes and newlines. We mapped
each annotation through that encoding and checked the exact substring.
We used `jq -cC .` with `JQ_COLORS` and macOS grep with `--color=always`,
`GREP_COLOR` and the pattern `"[a-z_]+":`. Each program put three
opening commands in the record. Only the order inside those commands
differs between A and B. jq styles other tokens too. grep includes the
colon and emits erase commands. The programs are separate experiments.

Each [row](programs.csv) has 139 unambiguous sensitive mentions and 96
clean controls. The original and [aligned](../coordinates/README.md)
lookups use the same GLiNER scores within each input. A and B get
separate inference. Nym Small uses the experimental desktop policy.

| Program | Pipeline | Masks changed | Full A → B | Whole A → B | Clean alarms A → B | Added / cleared |
| ------- | -------- | ------------: | ---------: | ----------: | -----------------: | --------------: |
| jq      | Desktop  |             0 |    38 → 38 |     98 → 98 |            14 → 12 |           2 / 4 |
| jq      | Aligned  |             0 |  137 → 137 |       1 → 1 |            69 → 65 |           1 / 5 |
| jq      | Nym      |             1 |  124 → 125 |       8 → 8 |              1 → 1 |           0 / 0 |
| grep    | Desktop  |             0 |    50 → 50 |     80 → 80 |            47 → 50 |           5 / 2 |
| grep    | Aligned  |             0 |  137 → 137 |       1 → 1 |            74 → 69 |           2 / 7 |
| grep    | Nym      |             1 |  132 → 132 |       2 → 3 |              1 → 1 |           0 / 0 |

Without color both GLiNER lookups fully covered 137 mentions and missed
none completely, with 74 alarms. Nym covered 136 fully, missed one
completely and raised two alarms. The colored records differ from plain
JSON in many ways. The matched A/B comparison measures only order.

In [individual messages](messages.csv) Nym gained nine positions on
`c25` with jq and lost four on `c17` with grep. All paired input ID
shapes matched. Applying A's decoded proposals to both texts, then
repeating with B's proposals, removed all mask changes. After Node
stripped terminal controls, 23 jq and 41 grep desktop outputs differed
between A and B across the 192 pairs. These string comparisons cannot
tell us what a terminal displays.

## A second key test on the original logs

The [exploratory follow-up](scope-plan.md) ran [grep](../../../scripts/studies/transfer/raw.ts)
on the original messages with a broader assignment pattern, preserving
context lines. We separated any match overlapping a sensitive annotation,
including ambiguous marks, before scoring. The table counts [changes](raw.csv)
only where grep highlighted something and touched no sensitive mark.

| Panel                                 | Positive inputs | Mentions | Changed masks, desktop / aligned / Nym | Clean inputs with highlights | Alarm status changes, same order |
| ------------------------------------- | --------------: | -------: | -------------------------------------: | ---------------------------: | -------------------------------: |
| Edition 2                             |              46 |       70 |                              1 / 0 / 0 |                           42 |                        5 / 3 / 0 |
| [December 20](../desktop-transfer.md) |              20 |       45 |                              0 / 1 / 2 |                           25 |                        3 / 1 / 0 |

In Edition 2, the second `Cora Vennlake` in `a21` lost coverage of the
surname. The full name was already visible on the first line where it
appeared. On the earlier panel, `glyph` lost coverage under aligned
GLiNER. Nym gained positions in `glyph` and `broadcast`. Input ID
shapes matched and neither fixed proposal stream changed a mask.

There were no changes on the three and four overlapping positives
(five and ten mentions). The other 47 and 72 positives had no matches
(64 and 174 mentions). The corresponding 54 and 71 clean no-ops also
matched exactly. These two panels had already been studied. Differences
from the wrapper could reflect selection, escaping, proximity or context.

## Every order on one invoice

We selected `b21` after seeing an effect. [All 32 orders](invoice.csv)
have the same screen and a single 90-ID window. The five sites are
event, payer, event, payer and person. `AAAAA` to `BAAAA` changes IDs
10 and 13, counting from zero. The second line stays byte-identical.
Desktop left the name untouched in all 16 A-first orders. B-first gave
four misses, four address replacements and eight organization plus
address replacements. Aligned GLiNER gave one person replacement in
each of the 32 orders. This is a complete enumeration for one example.

For both lookups, replaying each order's decoded predictions on all-A
text (`onA`) reproduced the name mask. Keeping just proposals touching
the name (`only`) on the original text reproduced it too. Omitting
them (`without`) left every identifying position visible. These tests
localize the effect to a group of proposals. They cannot say which
internal computation produced them.

## Control sequence damage and terminal behavior

[Initial scoring](messages.csv) compared every opening, reset and
erase in order, and checked for leftover escape bytes. An SGR-only
comparison (`stylesA` and `stylesB` in [programs.csv](programs.csv))
reported no differences. The [engine](../../../src/core/detect/terminalStyle.ts)
recognizes styling commands, while the six `ESC[K` commands added by
grep erase to the right of the cursor. The commands have different
semantics in the [terminal specification](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html).

| Pipeline | Damaged records A / B out of 192 each | Missing erases A / B | Records with a fragment A / B |
| -------- | ------------------------------------: | -------------------: | ----------------------------: |
| Desktop  |                               32 / 33 |              33 / 33 |                       26 / 25 |
| Aligned  |                                20 / 8 |               20 / 8 |                        20 / 8 |
| Nym      |                                 0 / 0 |                0 / 0 |                         0 / 0 |

For a [matched control](erase.csv), replace opening plus erase with
reset plus opening, and closing reset plus erase with two resets.
`ESC[m` and `ESC[K` each take three bytes. Lengths, identifying offsets,
input ID shapes and the displayed input agreed in this one-line setting.
Neither lookup damaged these commands even with the original predictions.
The converse replay put the new predictions on the original grep text.
That damaged 37 and 44 desktop records. This shows why scoring only the
model would miss part of the problem.

The matched control cost all 15 covered positions of `b18` and recovered
nine in `b28` under desktop GLiNER in both orders. Holding predictions
fixed eliminated these changes. Neither aligned mask changed. Simply
dropping the erases shortened each record by 18 bytes and changed 46
and 47 desktop masks across 40 and 41 inputs. These are diagnostics,
not proposed rewrites.

We [compared displays](display.json) in isolated tmux sessions using
640 columns and a reset after each document. Styles carry across internal line breaks.
We compared captured text including attributes (`capture-pane -ep`),
not screenshots. All variants within each tested input group agreed,
including the 32 invoices, original messages, JSON pairs, erase controls
and earlier block and individual contrasts. This checks one emulator,
starting from blank lines without wrapping.

We then isolated each of the 51 desktop outputs with a remaining escape
fragment in its own pane after a fixed previous line. A second pane
received the same output with just the orphan `ESC[` removed. The
current line's text differed in all 51 comparisons. In five A and seven B
outputs the preceding line changed too. For example, on clean `a14` in
A, the worker replaced just the `K` with `Schamberger, Yost and Rohan`.
The initial `S` completed a scroll command. The first combined display
check mixed records as a result, so we discarded its output comparison
and isolated the probes. The spelling of the fake depends on salt.
These counts concern one salt and repeated inputs. They describe a
terminal interpreting the output, not the Leshy text preview.

## What if only the model reads plain JSON?

In an [exploratory crossover](projection-plan.md), we reused the
captured proposals on both inputs. In [projection.csv](projection.csv)
the first letter denotes the input to the model adapter and the second
the input to the rest of the system, including Nym selection. `p` means
plain JSON and `e` means emitted text. Both ordinary runs (`pp` and
`ee`) must reproduce the earlier result hashes. For each emitted record
we [mapped](../../../scripts/studies/transfer/projection.ts) positions
through only the known control sequences. We kept commands between
the first and last visible characters of a prediction. Every plain
proposal mapped to emitted text and back exactly.

Across all three pipelines, both programs and both orders, **every
identifying mask followed the model input**. On these records `pe`
agreed with `pp` and `ep` agreed with `ee` for every mention. This
does not imply equal clean edits, fakes, key names or syntax. In the
reverse direction (`ep`), commands alone have no plain-text span.
For jq we dropped 990 of 1,762 desktop proposals in A and 980 of
1,731 in B. For grep the counts were 239 of 1,140 and 274 of 1,162.
They are projections to an empty range, not thousands of independent
false positives.

The table compares `ee` with `pe`. Identifying losses and gains count
letters and numbers. Added and cleared alarms count clean inputs out
of 96. Invalid counts parse failures out of 192 records after stripping
only intact commands from the tested vocabulary. Shape failures include
invalid JSON, plus changes to the parsed keys, their order, `level`,
`retry` or the string type of `message`. The check is on the parsed
object and cannot detect duplicate keys collapsed by JSON.parse.

| Program | Pipeline | Lost / gained A | Lost / gained B | Alarms added / cleared A | Added / cleared B | Invalid A / B → projected A / B | Shape failures A / B → projected A / B |
| ------- | -------- | --------------: | --------------: | -----------------------: | ----------------: | ------------------------------: | -------------------------------------: |
| jq      | Desktop  |       1 / 1,404 |       1 / 1,404 |                   61 / 1 |            64 / 2 |                  13 / 4 → 3 / 3 |                         16 / 6 → 5 / 5 |
| jq      | Aligned  |           0 / 9 |           0 / 9 |                    9 / 4 |            13 / 4 |                   5 / 5 → 3 / 3 |                          6 / 5 → 5 / 5 |
| jq      | Nym      |         0 / 131 |         0 / 122 |                    1 / 0 |             1 / 0 |                   0 / 0 → 1 / 1 |                          0 / 0 → 1 / 1 |
| grep    | Desktop  |       1 / 1,235 |       1 / 1,235 |                   30 / 3 |            28 / 4 |                 33 / 34 → 0 / 0 |                        33 / 34 → 0 / 0 |
| grep    | Aligned  |           0 / 9 |           0 / 9 |                    6 / 6 |             8 / 3 |                  22 / 8 → 0 / 0 |                         22 / 8 → 0 / 0 |
| grep    | Nym      |          0 / 36 |          0 / 40 |                    1 / 0 |             1 / 0 |                   0 / 0 → 0 / 0 |                          0 / 0 → 0 / 0 |

Neither plain-output arm had any shape failure. No `pe` run damaged
the control sequence stream. On desktop `pe` recovered all 98 jq and
80 grep whole misses, with no new whole misses. The one lost position
in each comparison was the conjunction `i` in `Luneta i Kłos` (`b32`).
This is a loss under the metric, with little identifying value alone.
The alternate lookup recovered its one whole miss per program and
order. Nym recovered seven in each jq order and one and two in grep.
The two colored orders gave identical `pe` masks.

On the original desktop pipeline, switching A to B made two jq records
stop parsing while eleven started parsing. For grep the respective
counts were ten and nine. Across the same pairs no sensitive mask
changed. This is a separate reason to compare results per document.

Projection fixed all thirteen original jq parse failures in A and
all four in B. It introduced three new failures in each order, on
the positive example of `a19` and both sides of `c21`. Two other
records parsed with a changed key in each order. In `a19` the replacement took
the `n` of an escaped newline, leaving a backslash before a fake
name. In `c17` the parsed JSON had a key named `bridget` instead
of `retry`. In a post hoc [replay](record-example.json) we withheld
just the settled evidence overlapping `Retry Queue` from repeat
discovery. That restored the key and left the message byte-for-byte
identical after parsing, on the positive and clean jq records in
both orders. Both grep orders kept the key throughout. This check
concerns the proposed plain-input experiment, not the desktop default.
