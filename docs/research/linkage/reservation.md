# A deleted name can still affect a suggested fix

[Plan](reservation-plan.md) · [Paired records](reservation.csv) ·
[Totals by salt](reservation-summary.csv) · [Follow-up](word.csv)

In a two-line document the first field belongs to Alexandre. The
second belongs to Alex. Without the second field, Alexandre becomes
Alex under the fourth research salt. Once both are detected, the
generator rules out Alex because it is an original. Click Keep for
Alex and that restriction disappears. Both fields now say Alex.
This describes a simulated Keep override. We did not drive the UI.

A natural repair would keep Alex unavailable as long as it remains
in the Keep list. But [ordinary edits](../../../src/state/session.svelte.ts)
can delete the line while retaining the list. A fresh paste clears
that history. With this repair the exact same text and salt can
now give two different first names depending on the edit history.

## Separating three requirements

We [changed one rejection condition](../../../scripts/studies/linkage/reservation-hook.ts)
in a Node process running the rules engine. We left the detector,
Keep logic, ordering and other generation checks alone. These
interventions are research simulations. None shipped.

For each of eight salts take all authored candidates and the first
128 predicted English collisions in source order. This gives 19
authored and 1,024 English opportunities, each with a neighboring
control. Repeat with the public word in uppercase. All pairs had exact
edits on both fields initially, and all Keep actions restored the
second field while retaining an exact edit on the first. All edit
ranges in source coordinates, types and detectors agreed within
each intervention comparison. The unmodified original-spelling Keep
outputs matched the earlier rules capture.

The table covers **only the selected positive cases**. Each column
has 1,043 opportunities across eight salts. Duplicate means equal
after lowercasing and NFC normalization. After deletion we compare
the complete output with a fresh paste of the remaining line.

| Rejection condition added                | Duplicates | Duplicates with uppercase public field | Differs after deletion | Differs after deletion, uppercase |
| ---------------------------------------- | ---------: | -------------------------------------: | ---------------------: | --------------------------------: |
| None                                     |      1,043 |                                  1,043 |                      0 |                                 0 |
| Equal to a kept value                    |          0 |                                  1,043 |                  1,043 |                                 0 |
| Equal ignoring case                      |          0 |                                      0 |                  1,043 |                             1,043 |
| Ignore case and require literal presence |          0 |                                      0 |                      1 |                                 0 |
| Ignore case and require a whole word     |          0 |                                      0 |                      0 |                                 0 |

All corresponding control columns were zero. No intervention changed
the first fake on a control. On the uppercase positives the unmodified
first fake **already** matched the public spelling ignoring case before
Keep, when compared with the original second value. Keeping the uppercase
field exposed the resemblance without changing the first fake. The
case-insensitive policies repaired it by changing that fake. On the
original spelling they instead kept the pre-correction first fake.

The last row was added **after** inspecting the single remaining
exception. It was Alexandre and Alex, English source 93 and public
index 89, salt 3. Checking for a substring still finds Alex in
Alexandre after deleting the second line. We required the literal
kept spelling bounded by edges or characters other than Unicode
letters, marks and numbers. We reran every pair and rechecked the
original arm. This is a regression example, not independent validation.

These fixtures put two simple fields on their own lines. A word can
also occur inside a longer protected value, a field label or a different
record. A word test does not identify a visible standalone person.
A change to the rejection policy affects [existing mappings](../../adr/0002-consistency-derivation.md).
Check the final displayed output, unrelated occurrences, styled and
encoded strings and repeated references before considering a product
change. Removing within-document duplicates can still make a person's
fake differ from the one used in another document.

## Reproduction

After preparing the [candidate lists](extensions.md#accidental-duplicate-displays-under-keep)
with `node "$t/collision.ts" "$d" "$out" prepare`, use the same
[working directory](README.md#evidence-and-reproduction).

```sh
node "$t/reservation.ts" "$d" "$out"
python3 -B "$t/extensions.py" "$out" reservation > "$out/reservation-summary.csv"
node "$t/reservation.ts" "$d" "$out" word
```

Compare the three CSV files here byte for byte. The last three
indicators in the paired tables record changes to the first fake
relative to before Keep, relative to the original Keep implementation,
and differences in the complete output after deleting the second line.
