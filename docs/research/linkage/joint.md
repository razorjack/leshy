# A unique answer can be a new error

[Directory plan](joint-plan.md) · [Cards](joint-cards.csv) ·
[Queries](joint-queries.csv) · [Decisions](joint-summary.csv) ·
[Worker receipts](joint.json) · [Batches](joint-batches.json)

In one 32-entry roster, Corven and Serrovale both became Lora when
released separately. A recipient seeing Lora in a private follow-up
could not choose between them. Sending the roster as one document
made only Corven appear as Lora. Reversing the directory gave the
name to Serrovale. The private follow-up never changed.

## Pair the decisions, including abstentions

We divided the [128 operators](roster.md) into groups of 32 in 16
deterministic partitions. In each partition, each query has one
directory containing its operator and three without. The recipient
knows the directory fields. It looks for a uniquely matching display
anywhere in the released private follow-up. We reused the same private
releases, kept the salt fixed within a comparison and changed only
how the public directory was produced.

Every public slot had an exact person edit in all three arrangements.
For full names all public assignments and all recipient decisions were
unchanged for all eight salts. For shortened references (final word on
both sides) 7,423 private queries were fully covered. These gave
118,768 decisions with the operator present on salt 0.

| Directory              |  Right | Wrong | Abstained |
| ---------------------- | -----: | ----: | --------: |
| Separate releases      | 97,167 |   117 |    21,484 |
| One document           | 97,303 |   254 |    21,211 |
| One document, reversed | 97,304 |   253 |    21,211 |

Exactly 273 decisions changed on combining the directory. All were
abstentions becoming selections. **136 became right and 137 became
wrong.** Reversing the combined directory changed which person was
selected on all 273. Every change came from **one pair of words**,
indices 98 and 119, together in groups 10, 26 and 50. The 273
observations are repeated consequences of that pair. Even without
filtering the private queries for coverage the same 273 changed.

We also required the readable private field itself to equal the shared
display after normalization. The [offline check](../../../scripts/studies/linkage/verify.py)
matches the [private fields](roster.csv) to the directory queries by
layout and actor. This leaves 78 queries across 44 layouts, each
repeated in three groups. Of the 234 abstentions, 117 became correct
and 117 became wrong. Each operator contributed 39 messages to each
directory, so choosing the same operator for every message in a
directory guarantees the even split.
The effect survives excluding matches elsewhere in the log.

With the operator absent there were 1,626 wrong selections in 356,304
covered decisions under all three presentations on salt 0. Other salts
behaved differently. On salt 6 combining the directory added 519 wrong
selections among absent operators. On reversal 577 absent decisions
changed, including 404 switches from one wrong actor to another.
Checking only whether an answer is wrong misses these switches.

Across the eight salts, joining the directory gained 124–983 correct
answers with the operator present, lost none and increased wrong answers
by 137–1,004. Counts describe the chosen permutations and field formats.
The [two-line test](order.md) used different words and measured what
happens conditional on a collision. Here assignment changes occurred in
just 3–21 of 2,048 directory entries per salt. Reporting the unchanged
majority is important.

## A third name changes

In group 16, salt 6, 60 covered private messages concerned Lenčar
(actor 47). In the original order, 56 searches selected Lenčar.
Reversal switched all 56 to Vellard (actor 59). The remaining four
abstained in both orders. The [offline check](../../../scripts/studies/linkage/verify.py)
reconstructs the choices from the directory and query tables.

Reversing the input put Pădurilă before Vellard
before Lenčar. In isolation the first two would both be Janie. The
third would be Ellis. The [smaller replay](cascade.json) used just
these three `last_name` fields in the shipping worker.

| Input order               | Display order         |
| ------------------------- | --------------------- |
| Lenčar                    | Ellis                 |
| Pădurilă, Lenčar          | Janie, Ellis          |
| Vellard, Lenčar           | Janie, Ellis          |
| Pădurilă, Vellard, Lenčar | Janie, Ellis, Garrett |
| Lenčar, Vellard, Pădurilă | Ellis, Janie, Jay     |

Neither earlier name alone changed Lenčar. Together they did. After
seeing the large-directory example we [specified a screen](cascade-plan.md)
and replayed both orders of all 22 pairs of actors and salts sharing
an isolated short display. Four orderings across three salts gave the
second actor a display also used by a third operator in isolation.
We replayed every nonempty ordered subset of each triple and its
control, 89 requests after deduplication within salts. All fields
remained readable with exact person edits. Removing either prior actor
restored the third actor's isolated display in all four cases. Changing
the first actor to a control did too. Two cases share Vellard and
Lenčar and the same control. This is a deliberately selected mechanism
test. [Pair batches](ties-batches.json) · [Subset batches](cascade-batches.json)

### Testing the proposed cause

We then [intervened](../../../scripts/studies/linkage/owners-hook.ts)
in the table that records which fakes are already assigned inside a
document. We first reproduced the displayed names for all 89 worker
requests through the rules engine. This additional Node replay
checks the generator with the marked spans verified. The worker code
and the application were unchanged.

- Skip registering the first Janie. The three become Janie, Janie,
  Ellis. Skip registering Ellis instead and they become Janie, Ellis,
  Ellis. Either intervention restores the original final display.
- Remove Pădurilă and start with Janie occupied. Vellard and Lenčar
  again become Ellis and Garrett. Occupy just Ellis and submit Lenčar
  alone. It becomes Garrett. Reserving an unrelated control name
  leaves the two-person result unchanged.

The [same interventions](owners.json) gave corresponding outcomes
on all four selected triples. The first entry took a candidate that
the second would otherwise have used. The second's next candidate was
the third's first choice. No edit to the private follow-up or change
in detection was needed. Allowing duplicate assignments here tests
causation. It would also sacrifice the very distinction the generator
is trying to preserve.

## Reproduction

After the [roster capture](roster.md#reproduction), use the same
directory. Process ties before the selected triples. Run the owner
interventions in a separate Node process.

```sh
node e2e/linkage.ts "$d" joint ties cascade
node "$t/joint.ts" "$d" "$out"
python3 -B "$t/joint.py" "$out" > "$out/joint-summary.csv"
node "$t/cascade.ts" "$d" "$out"
node "$t/owners.ts" "$out"
```

Compare parsed JSON and byte-identical CSVs. In the card table three
32-entry blocks give the separate, joint and reversed records in the
original actor order. States follow the roster convention. Assignment
change bits compare the raw lines, including case. The query table
lists matching display IDs separated by plus signs for each of the
128 actors, with dots between actors. The IDs are local to this
experiment and salt. The Python summary recomputes all selections from
these two tables. Its `reverse` changes compare reversed with joint.

## Do these examples reach the application?

After scoring, we [replayed](controls.json) the Lenčar reductions and
the Wera / Ines pair through the built Desktop 0.9.2 interface in a
temporary profile. All nine displayed outputs and the text sent to
Copy agreed with the respective examples. We also used both the text
and table controls for Tevi / Salma and Selin / Ruben, plus their two
[neighbor controls](collisions.md). Both selected pairs produced a
duplicate through either control. Neither neighbor did. Undo restored
all eight original outputs. These were deliberately selected checks
of the interface. Clipboard writes were intercepted in memory. The
test did not inspect the operating system clipboard or save a file.

```sh
node e2e/linkage-controls.ts "$out"
```
