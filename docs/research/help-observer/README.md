# A surname can be visible through a change elsewhere

We gave a deterministic observer a program's help line, the exported
line and a dictionary of 1,095 synthetic surnames. It never saw the
private name field. When the declared surname matched a word in the
help line, the observer guessed correctly in **33/132** assignments
with desktop GLiNER X-Small. When the surname was a same-length
decoy, the observer made **4/132** false guesses. The difference
was 22 percentage points. All 264 private fields were fully covered.

This experiment tests a mechanism under deliberately favorable
conditions. We selected lines containing exactly one distinct dictionary
word. The dictionary therefore identifies one possible answer even
before seeing the export. We test whether the edit distinguishes a
real match from a decoy. We cannot estimate how frequently the observer
could recover a surname from ordinary logs, or identify a person.

## A dictionary-selected sample

The [plan](protocol.md) and [sample](messages.json) at `bab8fb9`
preceded the runs. Of 3,864 distinct lines within 25 local programs,
219 qualified. We kept at most two per program and matching surname.
The 33 selected lines represent 12 programs and nine words. Four
placements per line combine two given names with two field orders.
Each has one matching assignment and one decoy. All are synthetic.
Some messages are fragments of help text.

The observer compares case-insensitive ASCII words. If the unique
dictionary word in the original disappears from the exported help
line, it guesses that word. Otherwise it abstains. A second observer
knows the decoy too and guesses it instead of abstaining. A fixed guess
in that two-choice task gets 132/264 by construction.

| Pipeline           | Correct / 132 matches | Wrong / 132 decoys | Abstained / 264 | Two-choice correct / 264 | Correct / wrong after blocking |
| ------------------ | --------------------: | -----------------: | --------------: | -----------------------: | -----------------------------: |
| Rules              |                    24 |                  0 |             240 |                      156 |                          0 / 0 |
| GLiNER X-Small     |                    33 |                  4 |             227 |                      161 |                         10 / 4 |
| Demo Newmean Small |                    28 |                  4 |             232 |                      156 |                          4 / 4 |
| Nym Small          |                    26 |                  1 |             237 |                      157 |                          2 / 1 |

The second salt reproduced these counts. Blocking withholds settled
evidence that overlaps the full name only at repeat discovery. The
private fields remained covered. See [per-line results](message.csv).
The zero-based index selects the corresponding message.

| GLiNER by program | Matching assignments | Correct | Wrong on equally many decoys |
| ----------------- | -------------------: | ------: | ---------------------------: |
| rg                |                   24 |       4 |                            0 |
| fd                |                   12 |       0 |                            0 |
| jq                |                    4 |       0 |                            0 |
| bat               |                   16 |       4 |                            0 |
| tar               |                    4 |       4 |                            0 |
| bzip2             |                    8 |       4 |                            0 |
| ffmpeg            |                    4 |       2 |                            0 |
| rsync             |                    8 |       0 |                            0 |
| zstd              |                    8 |       0 |                            0 |
| cmake             |                    8 |       4 |                            0 |
| clang             |                   32 |      11 |                            4 |
| file              |                    4 |       0 |                            0 |

Block contributed 16 of 48, Will zero of 36, Man two of 16, Fish
four of eight, Hand zero of four, Marks four of four, Swift two of
eight, Lam one of four and Asan four of four. All four wrong answers
also came from Asan. That line gave no information about the assignment.
Excluding Will and Block leaves 17/48 correct and 4/48 wrong.

## Why did six guesses above baseline survive blocking?

After observing the main results we crossed each field value with the
predictions from both same-length alternatives. The [swap table](swap.csv)
records whether the help word disappeared. The first letter is the
input field, the second is the source of the predictions. M denotes
a match, D a decoy. In column order MM, MD, DM, DD:

- In 23 GLiNER pairs the pattern was `1100`. The guess followed the
  actual field regardless of which prediction list we supplied.
- Five had `1010`. The guess followed the prediction list even with
  the other field in the text.
- One had `1110`. Either change from the decoy condition sufficed.
- Four had `1111` and 99 had `0000`. The guess did not discriminate.

With the repeat intervention, six pairs had `1010`, four had
`1111` and the rest had `0000`. A field can influence a prediction
on the message without a repeat link surviving in the output.
Holding only the final replacement map fixed would miss this path.

## What happens to real references?

In [164 deduplicated synthetic references](repeat.csv) we used a
sentence asking for the same person by surname. On GLiNER both
occurrences remained fully covered in all cases, with or without the
repeat intervention. Literal agreement between the standalone token
and the last token of the replaced name fell from 145 to zero.
Nym covered both in 160 cases and had 32 agreements. After blocking
those counts fell to 126 and zero. Exact strings can differ even with
a correct internal link. The next experiment checked that directly.

### Is the same person recognized in a different sentence?

We [specified](ownership-plan.md) five contexts and selected 64 other
surnames before the follow-up. Each context has two orders, so there
are 128 documents per cell. All include a full name. In one condition
the standalone surname denotes the same person. In the other it
denotes somebody else. Both are sensitive. We count an explicit link
when the exact person span carries the declared name as its owner and
`last` as its part at generation. The [breakdown](owners.csv) includes
the final reference type and source. All full-name fields were covered.

| Context             | Same person, GLiNER links | Same person, Nym links | Different person, GLiNER whole misses | Different person, Nym whole misses |
| ------------------- | ------------------------: | ---------------------: | ------------------------------------: | ---------------------------------: |
| Please ask …        |                       124 |                     18 |                                     0 |                                 85 |
| Direct address      |                         0 |                     54 |                                     1 |                                 97 |
| Can … retry         |                         0 |                     69 |                                     0 |                                103 |
| Heard back from …   |                         0 |                      0 |                                     0 |                                 21 |
| Timestamped speaker |                       114 |                    112 |                                   116 |                                114 |
| **Total / 640**     |                   **238** |                **253** |                               **117** |                            **420** |

The initial advantage on “Please ask” replicated in that sentence
but reversed across the five contexts. GLiNER fully covered both
mentions in 638 linked cases, Nym in 637. Among the explicit links,
234 and 250 produced exact surname agreement. No distinct-person
control was linked to the declared name by either system.

For a **different person**, the [paired results](paired.csv) show
305 surnames fully covered by GLiNER and wholly missed by Nym. Both
missed 115. Nym partially covered two that GLiNER missed. The other
218 were fully covered by GLiNER and fully (201) or partially (17)
covered by Nym. Of 420 Nym whole misses, 407 had no adapter proposal
touching the surname. For every GLiNER whole miss a proposal reached
the engine, including 116 timestamped speakers. A touching proposal
can be mistyped or cover a fragment. See [stage counts](stages.csv).

Deleting predictions touching the standalone surname raised links
to 618 for each model, but lost coverage in eight linked GLiNER cases
and seven linked Nym cases. On the distinct-person controls it left
628 of 640 surnames wholly missed on each system. An oracle that knows
the reference position still cannot safely assume its owner.

These are deliberately short, repeated English constructions. They
are evidence for a new evaluation stratum, not for estimating desktop
risk. The next evaluation should vary record structure and language,
include multiple plausible owners and sample independently written
references with no full name anywhere in the input.

## Reproduction

Node 24.18.0 on voidray, macOS arm64, ONNX Runtime 1.27.0, shared
load. The help study used single-thread WebAssembly for GLiNER and
Newmean and six threads for Nym. The follow-up used six for both.
No performance comparison applies. Use the committed messages for
replication. Running `node scripts/studies/help-sample.ts` on a
different machine may select other lines.

```sh
dir=$(mktemp -d .benchmark/observer.XXXXXX)
for id in rules gliner demo nym; do
  node scripts/studies/help-observer.ts "$id" "$dir"
done > "$dir/digests.txt"
for table in message repeat swap; do
  awk 'FNR == 1 && NR != 1 { next } { print }' "$dir/rules-$table.csv" "$dir/gliner-$table.csv" "$dir/demo-$table.csv" "$dir/nym-$table.csv" > "$dir/$table.csv"
done
node scripts/studies/ownership-panel.ts "$dir/ownership.json"
node scripts/studies/ownership-score.ts "$dir/ownership.json" "$dir"
for file in digests.txt message.csv repeat.csv swap.csv owners.csv paired.csv stages.csv; do
  cmp "$dir/$file" "docs/research/help-observer/$file"
done
```

[Digests](digests.txt) cover the inputs, predictions and outputs of
each observer run. The ownership panel's corpus, capture and paired
output digests are respectively
`246a0d62dbc07d3f12cd4da4340d8c4cebafa849da16f3661099a0d97d2f969c`,
`976c5727fff601c10aee9a175194337f95002cc51ff1b71a0a6077a04759ebad`
and `fe8b406b60170c771c2d68c7a4fd9ea06f0f0030c114689246404d9487ce0fd1`.
