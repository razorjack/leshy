# Does an exact-match observer miss information?

December 25, after the primary salt of the ticket study. Exploratory,
using the 72 existing layouts. On the covered full-name pairs the exact
reader linked none of the unrelated-ticket positives when we changed
the roster salt. That reader cannot exploit the visible form of the
new names. A zero here does not establish unlinkability.

## Two public roles, one private event

Generate two separate public records (same public duty template,
different actor) and a private record (follow-up template). The
recipient knows who appeared in each public role. The private actor
is equally likely to be either one. The observer sees the public
templates and three scrubbed strings, never their original names.
Compare a shared salt, different salts between public and private, and
different salts plus the same fixed English generator locale. Use
every layout and eight salts. Clear cached model predictions between
distinct texts. Check the same letter and digit coverage and parse
success for all three records across all conditions before making a
matched comparison. Give every layout both possible answers. Report
entire pairs and the whole sample separately to avoid selection by
outcome. Use first on abstention for a forced two-choice score.

Start with the unmodified first two full names. Then take simple
invented Latin-script names in deterministic layout order, cycling
as needed. Vary only the second operator.

- Unmodified Latin control. Both use the English fallback.
- Change one letter to introduce a Polish or German marker (separate
  arms). Check that the selected locale changes as expected.
- Add a third word. Separately, change the name to uppercase.

Readout rules fixed before these runs:

1. Exact NFC lowercased slot equality, as in the main study.
2. Compare the last displayed word with the pinned English, German and
   Polish surname vocabularies. Use only a unique vocabulary assignment.
   Ambiguity or unknown membership means abstention. Never infer actual
   language or nationality.
3. Compare whitespace token counts. Separately compare all-uppercase
   versus other casing, requiring at least one cased letter.
4. Predict only if exactly one public value matches the query on that
   feature, with all three values available. Never combine rules.
   The context-only rule has no varying text and always picks first.

In the language-marker arms the main contrast is a vocabulary-based
decision after salt rotation with automatic versus fixed locale. In
the word-count and uppercase arms it is the corresponding shape
decision with a fixed locale, against the Latin control. This is a
deliberate stress test. Record how often the conditions for the same
distinction exist in the unchanged layouts. A difference isolates
information in the released records, not the frequency of these priors
or human inference. Do not select or drop names after seeing outputs.

## Results

[Raw choices](appearance.csv) · [Decision counts](appearance-summary.csv) ·
[Examples and receipts](appearance.json) · [Physical batches](appearance-batches.json)

On the unmodified cases, the vocabulary reader added **no forced-choice
advantage on the first salt** after changing the private record's salt.
It made one correct call and abstained on 143. Choosing first on every
abstention yielded 72/144. Over eight salts it made one to six correct
calls and no wrong ones, with forced scores between 72 and 75. The word
count and uppercase readers always abstained. The authors were asked
for two-word names. This set cannot tell us how prevalent these cues are.

In the stress test, 47 layouts with two simple Latin names supplied
donors for all 72 templates, cycling in panel order. We changed the
last letter of the second name to ń or ü, inserted a middle word
or uppercased the entire name. The first two changes exercise specific
generator branches. The last two test surface features directly.
We gave two different public records the same line template. The
private query uses another template and can refer to either actor.

| Second name      | Reader             | Correct / wrong / abstained, all 144 | Forced correct | Correct / eligible with exact person edits |
| ---------------- | ------------------ | -----------------------------------: | -------------: | -----------------------------------------: |
| Unmodified donor | Surname vocabulary |                          0 / 0 / 144 |             72 |                                       0/92 |
| Polish marker    | Surname vocabulary |                          76 / 0 / 68 |            110 |                                      74/84 |
| German marker    | Surname vocabulary |                          68 / 0 / 76 |            106 |                                      67/86 |
| Third word       | Word count         |                         102 / 0 / 42 |            123 |                                      96/96 |
| Uppercase        | Casing             |                          86 / 3 / 55 |            113 |                                      78/78 |

These are separate comparisons using automatic locale and different
salts for public and private records. The last column requires all
four possible records to be readable and fully covered by exact
person edits under all three settings. Its two marker rows represent
35 distinct donor pairs each. With a fixed English generator the
vocabulary reader abstained on all 84 and 86 eligible marker queries
on the primary salt. The word count and uppercase readers retained
96/96 and 78/78. The automatic marker results varied across salts
from 54 to 74 and 58 to 72 correct on the respective restricted sets.

These observations follow the [locale markers](../../../src/core/generate/locales.ts)
and [name formatting](../../../src/core/generate/generators.ts).
This reader exploits a stable difference between candidates in the
public and private records. A form that uppercases every name could
erase it. A change of form could reverse it. Tests deliberately
assigning a cue to one person should never be pooled with ordinary
layouts. The [reader](../../../scripts/studies/linkage/appearance.ts)
looks up a displayed final word in the three primary Faker surname
tables and abstains on ambiguous membership. It has no access to the
generator's chosen locale.

Each row holds the two possible decisions in columns zero and one.
The four characters in each column are equality, dictionary, word count
and uppercase. A dash means abstention. The four flags for each filter
are in public-first, public-second, private-first, private-second order.
Use the [primary setup](README.md#evidence-and-reproduction) and compare
the regenerated CSVs and parsed JSON.

```sh
node e2e/linkage.ts "$d" appearance
node "$t/appearance.ts" "$d" "$out"
python3 -B "$t/extensions.py" "$out" appearance > "$out/appearance-summary.csv"
```
