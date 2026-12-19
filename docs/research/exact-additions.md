# Can adding one exact prediction expose another value?

## Protocol before evaluation

Freeze Leshy at `61f546e`. Start with decoded predictions from the two
shipping models in WebAssembly and with an empty set for rules-only
resolution. An intervention supplies exactly one annotated person,
organization or address, with its correct type, exact UTF-16 boundaries
and score 1. Append it after decoding, before the resolver. Leave
every other prediction in place. If the detector already supplied the
same type and span, leave that occurrence out of the intervention
and count it. Do not combine interventions on the same row.

### Populations

Use existing synthetic regression suites. Report the mixed development
and validation panels separately. Then test the previously studied
transfer, context, distance, echo, diagnostic, canonical representation,
terminal, service-pair, business, declaration, qualification and
heading panels. Use the development version wherever a pair exists.
Use only fully annotated cases. Keep the campaign holdout out of the
experiment. These panels reuse people and templates. They can identify
mechanisms but do not estimate how often a failure occurs in production.

### Comparisons

Separate insertions that are disjoint from **every** existing prediction
from ones with any overlap. In the first group the new raw mask strictly
adds correct coverage without affecting any unmarked position. In the
second, an existing prediction can already cover the entire value under
another type or with different boundaries. Separate these from partial
overlap. The empty baseline always belongs to the disjoint group.

Compare the source positions of final replacements, including all
previously covered marks. Count insertions that uncover any marked unit,
any letter or digit, and any formerly fully covered occurrence left
entirely unmasked. Distinguish the targeted mark from other marks,
including those on a different line. Count gains, newly touched
unmarked text, document-level changes in safety, full coverage of
the targeted mark after insertion and unchanged outputs. A gain in
one place cannot cancel a loss elsewhere. Count affected documents
separately. Check integrity and restore the old predictions on every
loss to verify the original result. Retain corpus, prediction, baseline,
intervention and loss digests.

The primary question is whether a disjoint insertion can uncover a
letter or digit in a separate mark on another line. A complete lack
of such cases is informative. Report local effects and interference
from overlapping predictions separately. If a counterexample exists,
test whether the failure survives without unrelated predictions and
whether changing the score or insertion order matters. Inspect examples
only in development. Keep the engine fixed for the full comparison.

## Results

No disjoint insertion uncovered any marked position. This held for
2,299 desktop and 23,179 demo insertions and for all 73,444 insertions
starting without model predictions. The proposed failure on a separate
line did **not** occur in the primary comparison. The secondary test
with partial overlap produced two losses, one on each model. Only
the demo loss affected a different line.

The 14 suites have 76,091 rows per backend. They supply the same
73,444 eligible annotations before skipping exact hits. Desktop already
had 50,456 such hits and demo 33,930. The remaining targets differ, so
the following counts cannot rank the models. The rules row starts with
the empty prediction set and adds one semantic prediction.

| Starting predictions | Raw coverage of target | Insertions | Results changed | Any marked gain | Any marked loss | New unmarked coverage |
| -------------------- | ---------------------- | ---------: | --------------: | --------------: | --------------: | --------------------: |
| Desktop              | None                   |      2,299 |             730 |             724 |               0 |                     8 |
| Desktop              | Partial                |      9,654 |           3,335 |           3,060 |               1 |                    96 |
| Desktop              | Full                   |     11,035 |           1,395 |             179 |               0 |                    18 |
| Demo                 | None                   |     23,179 |           8,038 |           8,005 |               0 |                    15 |
| Demo                 | Partial                |      9,180 |           1,972 |           1,715 |               1 |                    13 |
| Demo                 | Full                   |      7,155 |             246 |             149 |               0 |                    13 |
| Rules                | None                   |     73,444 |          21,538 |          21,255 |               0 |                    36 |

Even when existing predictions covered the whole raw target, adding
the correct type and boundaries gained marked coverage somewhere in
179 desktop and 149 demo interventions. These counts describe the
final output. They include gains on other mentions. The [full
table](exact-additions.csv) separates suite, model and overlap group.

### Which losses replicated?

Neither loss occurred on the mixed development panel, with 4,306
desktop and 4,670 demo insertions. Both occurred on mixed validation,
where desktop had 1,292 insertions and demo had 1,539. The affected
groups contained 715 and 615 partial overlaps, respectively. Desktop
lost nine marked units elsewhere in the same line and demo lost five
on another line. Both losses included a letter or digit outside the
target. Only the demo document went from safe to unsafe. Neither
intervention took a fully covered mark to an entirely untouched one.

Restoring the original predictions reproduced the original output.
In both cases a loss persisted when inserting first instead of last
and when lowering the added score from 1 to 0.6. Adding only the new
prediction to an empty baseline did not cause a loss. These checks
look for _any_ loss, so they cannot prove an identical mechanism.
We kept the validation examples out of manual inspection.

### Exact evidence can still leave an incomplete mark

The target remained incomplete after 26 desktop, 41 demo and 96
rules interventions. In the canonical development suite, an exact
organization prediction alone still left 24 marks incomplete. For
example, `11:24:30 café rouge: retry` yielded no replacement even
at score 1. The colon also fits the field-name filter. Treating every
timestamped label as an organization would require separate evidence
on technical controls.

The technical costs differ too. A rules baseline plus an exact person
prediction on `Robin Job` sometimes masked `Job` in `(Job ID: 56fe-24)`
on another line. In the terminal suite, 102 desktop interventions newly
touched unmarked text. On a colored key, adding an exact value could
leave the equals sign as a separate replacement when rules claimed
the value inside a larger prediction. Neither outcome is visible in
a count of newly unsafe documents.

### Reproduction

Run [addition-study.ts](../../scripts/studies/addition-study.ts) at
`ebec09b` with local models installed. For example,

```sh
node scripts/studies/addition-study.ts wasm canonical
node scripts/studies/addition-study.ts demo-wasm validation
node scripts/studies/addition-study.ts rules diagnostics
```

Use the suite names and backends in the CSV. Each suite's first row
contains the hashes of the cases, predictions, complete baseline
results, indexed intervention outputs and loss checks. We reused
decoded predictions with matching corpus and prediction hashes and
verified all 42 baseline result hashes against the [regression
panel](shipping.md#full-regression-panel-through-the-name-list-change).
The empty prediction set is evaluated through the same engine.
Counts are per insertion unless named as documents or units.
`remoteDocuments` counts losses of letters or digits across lines.
A document can participate in more than one group. An exact prediction
is an intervention using the annotation, unavailable during normal
inference. The experiment is a resolver check under shared load.
