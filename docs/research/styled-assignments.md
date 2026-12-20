# When the model replaces an equals sign

In a synthetic terminal log, the key in `company=Meadow Ridge Ltd` was
red. A desktop prediction started inside the color reset and ended after
`Meadow`. The field rule found the whole company on the visible line.
Subtracting the company from the prediction left just `=`. Leshy gave
that fragment a separate organization replacement. With the public test
salt, the visible result was `companyLangHand - Grant Ltd`. The corrected
result is `company=Hand - Grant Ltd`.

## Comparing two fixes

Use `61f546e` as the baseline. Both versions require an unquoted value,
an exact key immediately before the equals sign and terminal styling
touching the separator. Neither changes model inference.

- The broad trial adds the separator to the syntax excluded from all
  semantic predictions before computing fragments. This can trim a
  longer fragment like `=Queue` to `Queue`, changing its replacement.
- The [accepted version](../../src/core/detect/terminal.ts) preserves
  the separator only if a rule on the visible text found a span starting
  at the value and the remaining semantic fragment is just `=`. Validated
  spans retain precedence.

The [paired results](styled-assignments.csv) cover 12,638 qualifying
inputs per configuration. Only the two terminal suites changed. Each
changed desktop output recovered one equals sign. In the narrow version
every other replacement retained its source range, type and fake. Output
offsets can move when the extra fake disappears. The 19 additional edits
per desktop runtime in the broad trial changed a wider replacement.
We chose the narrower change to keep existing mappings intact.

| Desktop runtime     | Broad changes | Narrow changes | Narrow changes retaining all other mappings |
| ------------------- | ------------: | -------------: | ------------------------------------------: |
| WebAssembly in Node |            58 |             39 |                                          39 |
| Native in Node      |            56 |             37 |                                          37 |

Neither candidate lost marked coverage, added a clean alarm or newly
masked unmarked text. The ordered style sequences stayed intact in the
changed cases. These are syntax repairs. The number of unsafe documents
did not change. The two demo runtimes and rules alone had identical
outputs to baseline. The fixtures reuse vocabulary and layouts, so the
counts do not estimate how often people encounter the problem.

## Controls and reproduction

Use the [paired runner](../../scripts/studies/paired.ts) with the
[earlier panel](service-pairs.csv). For each of 55 suites and five
backends, verify the full input and prediction digests, then include
only rows containing both `\x1b[` (an actual escape followed by a left
bracket) and `=`. Five suites qualify. The CSV lists only these suites.
The corpus digest identifies the full suite. Prediction and output
digests cover the selected rows in order. Compare the source ranges,
types and fake strings after removing the old standalone equals sign
replacement. Check the ordered color commands separately.

For the broad variant, start with the baseline and use the same field
and style checks as `assignmentSeparators`, omitting the span-start
check. Add the resulting one-character ranges to `syntax` in
`terminalSpans` before subtracting it from semantic predictions.

For an embedded-value control, take the 15 values containing `=` from
[both continuation sets](../../scripts/studies/empty-lines.ts). For
each existing parent, separator and line break, surround the inner
key, equals sign or value with `ESC[31m` and `ESC[0m` in turn. This
gives 2,160 inputs. Run rules alone, then supply one organization
prediction at 0.92 over the whole styled token or starting one raw
code unit before its equals sign through the end of the token.
Both candidates left the baseline output unchanged in all three
conditions. Every visible character of the embedded value stayed
covered and every style command survived. These controlled predictions
test resolution independently of how often a model produces them.
The [unit tests](../../tests/terminal.test.ts) include the company
case, a wider prediction and a password containing an assignment.
