# What a reader can infer from a changed diagnostic

A reader who knew the message template and two possible surnames
picked the correct one in **48 of 64** synthetic assignments. All 64
private name fields were fully covered. A fixed guess got 32 right.
The advantage came from two of four programs. This is a deterministic
observer on selected examples, with no evidence about human readers,
real surname frequencies or identification of an individual.

## What the observer could see

We [fixed the design](observer-protocol.md) in `64442d7` before scoring.
These eight programs were absent from the earlier Git and Node probe.
We selected diagnostic words that could be surnames. On the primary
four programs, each template has two possible arguments, two given
names, two field placements and two surname assignments. The surname
either matches a fixed word in the template or is a paired decoy.

The observer receives the exported diagnostic line. It cannot see the
name field, internal ranges or salt. If the matching candidate has
disappeared from the line, guess it. Otherwise guess the decoy.
Restoring the original diagnostic made the observer guess the decoy
every time, giving 32 correct answers. The private field could contain
a completely unrelated pseudonym without affecting the decision.

| Primary desktop WASM, default salt | Correct / 16 | Matching surname recognized / 8 | Wrong guesses on decoys / 8 |
| ---------------------------------- | -----------: | ------------------------------: | --------------------------: |
| awk, Field                         |            8 |                               0 |                           0 |
| head, Line                         |           16 |                               8 |                           0 |
| Ruby, Key                          |            8 |                               0 |                           0 |
| Python struct, Pack                |           16 |                               8 |                           0 |

All 16 wrong answers were missed collisions. The observer never
abstained. The 64 trials represent four message and surname pairings.
Dropping either successful program gives 32/48 correct. Dropping
either other program gives 40/48. The result cannot separate the
effect of a word from the program that printed it.

## Controls and narrower conclusions

The [results](observer-results.csv) list each program and aggregate
separately. Do not pool salts, backends or aggregate rows.

- Both salts and all three backends gave 48/64 with template knowledge.
  Knowledge of the full message gave the same decisions because none of
  the chosen arguments could contain a candidate word. This design
  cannot establish that knowing the argument is generally irrelevant.
- Without the template, the specified observer guessed the absent
  candidate when the other appeared. On desktop it got 32 correct,
  16 wrong and abstained 16 times. Counting abstentions as unsuccessful
  gives 32/64. A fair coin on abstentions would give 40/64 in expectation.
  The comparison depends on the guessing rule.
- The four fixed help lines gave 20/32 on desktop. Only gzip contributed
  an advantage. The demo also scored 20/32 but made one false collision
  guess. These sparse controls cannot establish a false-positive rate.
- An exploratory observer with **no shortlist** guessed the single
  missing invariant ASCII word of three or more letters. On desktop
  it got 14 right, none wrong and abstained 50 times on variable
  messages. It got four right on the fixed messages. On demo the fixed
  lines produced one wrong guess as well. This observer relies on
  knowledge of the exact template vocabulary.

## Why this matters for repeat handling

In a post-hoc intervention we withheld settled spans from the private
name line when finding repeats. The diagnostic line and the original
ordered model predictions stayed fixed. All 64 private fields remained
fully covered. The two-choice desktop score fell to 33/64. The observer
without a shortlist made one wrong guess and no correct guesses.
Rules and demo both gave 32/64 with the shortlist.

The same intervention broke useful links. On 32 deduplicated genuine
references the desktop fully covered both mentions in 28 inputs with
or without the intervention. Under the default salt, the exported
reference matched the surname token of the replaced name in 11 cases
before the change and zero afterward. Under the second salt it went
from 13 to zero. This strict string check can miss legitimate variants.
It does not establish correct ownership. On demo even full coverage
fell from 28 to 16. Disabling propagation globally would be a poor fix.

The immediate follow-up is to sample more programs and vary several
words within each program. Add arguments that can themselves contain
candidate words and more realistic alternative surnames. A separate
article should disclose the enriched selection and the closed candidate
set in its headline result.

## Reproduction

Use local [study assets](shipping.md). Run both commands from the root
with the [timing recorder](timing.md) and shared load classification
when appropriate. Prefix each CSV with a mode column (`standard` or
`omit`) and keep one header. The second command instruments a disposable
engine copy. Both arms used the same prediction hashes for each backend.

```sh
node scripts/studies/template-observer.ts standard
node scripts/studies/template-observer.ts omit
```

[The scoring script](../../scripts/studies/template-observer.ts)
orders synthetic trials by ID digest and emits prediction and output
digests on standard error. The standard pass reproduced the original
predeclared counts and output digests after adding the exploratory
observer. The repeat rows report coverage and agreement only. Their
guess columns are unused.
