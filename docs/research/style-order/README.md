# Identical terminal styling, different protection

The two opening commands `ESC[1;35m` and `ESC[35;1m` select the
same two attributes, bold and magenta. Swapping them keeps the visible
text, input length and annotated offsets identical. On the 96 public
positive incidents with individual highlighting, the swap changed
which letters or numbers Leshy covered in six of 139 mentions with
shipping GLiNER, nine with aligned GLiNER and 16 with Nym Small.
**Changing only the commands on technical terms was enough** to change
protection on separate sensitive values. When we wrapped the whole block
instead, no default pipeline changed any of the 139 coverage masks.

These are familiar synthetic inputs and repeated views. The
[plan](../style-order-protocol.md) at `1983139` preceded the order
comparisons. We added two follow-ups after seeing them. We used the
[budget study](../budgets/README.md) pipelines. The per-label version
uses the already fitted floors. It is an exploratory system.

## Reordering all the individual highlights

A and B refer to bold first and magenta first. Each public row covers
96 pairs. Development has 192 pairs and 464 mentions. A change to a
single identifying position counts, even within a partial mention.
New and recovered count crossings into and out of a whole miss.

| Panel       | Pipeline           | Changed mentions | Affected positive inputs | Whole A → B | New / recovered | Clean alarms A → B |
| ----------- | ------------------ | ---------------: | -----------------------: | ----------: | --------------: | -----------------: |
| Public      | Shipping GLiNER    |                6 |                        5 |     85 → 85 |           3 / 3 |            50 → 50 |
| Public      | Aligned GLiNER     |                9 |                        7 |       3 → 2 |           1 / 2 |            51 → 52 |
| Public      | Nym Small          |               16 |                       13 |     21 → 23 |           2 / 0 |              1 → 1 |
| Public      | Aligned, per label |               16 |                       11 |     44 → 38 |          5 / 11 |            14 → 14 |
| Development | Shipping GLiNER    |                9 |                        8 |   240 → 242 |           4 / 2 |            55 → 52 |
| Development | Aligned GLiNER     |               26 |                       18 |     19 → 16 |           5 / 8 |            56 → 61 |
| Development | Nym Small          |               69 |                       59 |     90 → 94 |          11 / 7 |              0 → 1 |
| Development | Aligned, per label |               37 |                       28 |     80 → 68 |          9 / 21 |             9 → 12 |

Shipping GLiNER introduced six and cleared six public alarms. Its
unchanged totals conceal changes on both sides. Input ID tensor shapes
matched in every primary pair. All original public and development
captures reproduced the budget study's decoded proposals and window
digests. See [all commands](order.csv) and [role counts](roles.csv).
The four colors reuse the same underlying names. Do not pool them.

The _order_ of the two magenta parameters did not reverse the per-label
ranking. A larger change did. On development, using the short command
`35` without bold gave 145 whole misses for aligned per-label GLiNER
and 123 for Nym, compared with 80 and 90 for `1;35`. The shorter
command changes the styling, offsets and tokenization. On the public
incidents Nym had fewer whole misses under all ten commands. Comparing
panels still confounds authorship, role mix and which values were styled.

## Changing only the surrounding text

We [crossed](extension.md) the two command orders on technical terms
and sensitive values separately in the public positive inputs. The
sensitive group included ambiguous labels, but those were excluded
from scoring. In the [per-mention records](crossed.csv), each bit
denotes coverage of one identifying letter or number. The number of
input IDs in each inference call matched across the four cells.

| Pipeline           | Technical only | Sensitive only | Both | Technical only, lost / gained positions | Affected incidents / families |
| ------------------ | -------------: | -------------: | ---: | --------------------------------------: | ----------------------------: |
| Shipping GLiNER    |              2 |              2 |    6 |                                  0 / 18 |                         2 / 2 |
| Aligned GLiNER     |             11 |              8 |    9 |                                 73 / 21 |                        11 / 6 |
| Nym Small          |              7 |             20 |   16 |                                  30 / 4 |                         7 / 4 |
| Aligned, per label |             21 |             19 |   16 |                               168 / 114 |                        18 / 7 |

The first three columns count mentions that differ from A. For the
technical-only change we crossed the two raw inputs with both sets
of adapter predictions. Holding prediction coordinates, types and
scores fixed removed every coverage difference, in both directions.
This locates a dependence on the model path. It does not isolate a
particular token or numerical computation inside either model.

## Why some differences survive fixed predictions

The global swap can change characters **inside** a proposal. Keeping
the offsets and scores fixed still changes its source text in that
case. The [edge probes](edges.csv) replayed each stream on both inputs,
using A and B as separate sources. Aligned GLiNER had two affected
mentions with A predictions on development and one with B. In the public
inputs there was one with each stream. All involved a repeated value.

Trimming command characters at the proposal edges eliminated every
fixed-stream difference for both GLiNER lookups. We saw no loss on
previously stable masks in these pairs. Withholding the other occurrence
at repeat discovery also eliminated every difference, but lost positions
on previously stable names. For example, on development with aligned
A predictions it caused ten such losses. These are diagnostic
interventions. They do not address the changes in the model predictions
themselves, and the sample is too narrow to justify a repair.

## The command after the last visible character

The [block experiment](block-plan.md) removes any need to locate
individual names before applying styling. We added a second command
immediately before the reset. In the primary AA to AB contrast the
second command changes no visible character. The actual GLiNER input
IDs changed only at the ninth and sixth positions from the end. Nym
changed positions ten through seven from the end, including on its
five extra calls. Each GLiNER pipeline processed 192 calls, Nym 197.
These are one-based distances in the ID tensor, including special tokens.

The [results](blocks.csv) show zero sensitive mask changes at defaults
in all five paired comparisons, including swapping the opening alone.
On the primary trailing contrast, shipping GLiNER changed visible output
on 31 documents and added five clean alarms while clearing one.
Aligned GLiNER changed 32 outputs and added five alarms while clearing
three. Nym changed two outputs and no alarms. Even here the frozen
per-label GLiNER policy recovered one whole miss. All three default
systems retained every command sequence. The single-command A arm
reproduced the complete archived block result hashes.

## Reproduction

Node 24.18.0 on macOS arm64, verified local weights, WebAssembly
1.27.0 with six threads on voidray. Accuracy only. Keep captures local.
The capture hashes cover the corpus and the proposals. Output digest
columns in the tables hash the ordered list of per-document hashes.

```sh
dir=$(mktemp -d .benchmark/style.XXXXXX)
for suite in order crossed blocks; do
  node scripts/studies/style-order.ts "$dir" "$suite"
done
for script in style-order-score style-attribution style-block; do
  node "scripts/studies/$script.ts" "$dir" "$dir"
done
for table in order roles crossed edges blocks; do
  cmp "$dir/$table.csv" "docs/research/style-order/$table.csv"
done
```

The [software follow-up](../transfer/terminal.md) varied the commands
emitted by jq and grep without using the annotations to choose what to
color. It also checked the display in tmux and parsed the output as JSON.
Neither study establishes which command forms users paste.
