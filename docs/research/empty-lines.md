# Fields after an empty assignment

## Protocol before editing the scanner

At `cb77bb7`, rules alone cover `full_name="Ada Jones"` on its own
and after `Reason:` on the previous line. After `Reason=` the scanner
returns one pair, with key `Reason` and value `full_name=`. It misses
the name entirely. We encountered the pattern while checking the
[heading fix](accents.md).

Use the [line fixtures](../../scripts/studies/empty-lines.ts) to cross
eight parent labels, three parent separators, four line breaks or
indentations, six child formats and twenty child fields in each pool.
Fourteen child fields are sensitive. Six describe technical values.
Each pool has 11,520 rows. The second pool changes vocabulary and
includes alternate spellings of fields. Both pools share the layouts
and are visible to the implementer. We checked the standalone quoted
child lines with rules while assembling the fixtures. One telephone
number also matches a national identifier. Keep its intended phone
annotation and report coverage separately from type agreement.

Compare rules and the two shipping WebAssembly configurations in Node.
Count whole and partial child misses and any new damage outside the
child. Report results by parent operator and separate changes in
coverage from changes in output. Never accept a newly exposed marked
unit. Check the existing regression panel and detector toggles.

A line after an apparent empty field can instead be its value. In
384 additional cases, the entire continuation is a synthetic sensitive
value even though it resembles an assignment. A scanner that discards
the parent field can reveal that value. Keep the two interpretations
separate. Record the ambiguity when syntax alone cannot distinguish
them. Test repeated empty lines for progress and account for changes
to legitimate metadata before accepting a candidate.

## Results

A key-value scanner can consume the next field name as a value and
never inspect the field itself. Scanning again at the start of the
next line recovered every wholly missed child on these panels. The
first implementation also exposed parts of passwords, even though
it kept the original password detection.

Each row below has 8,064 marked fields. Incomplete means at least one
source unit was left uncovered. Whole means no marked unit was covered.
The [full results](empty-lines.csv) include coverage deltas and the
separate identifying-character test. For example, 1,832 desktop
development values had an uncovered unit at baseline, and 1,504 had
an identifying character left.

| Pipeline and pool    | Incomplete before | Incomplete after | Whole before | Whole after | Changed outputs |
| -------------------- | ----------------: | ---------------: | -----------: | ----------: | --------------: |
| Rules, development   |             5,116 |              192 |        4,956 |           0 |           5,004 |
| Desktop, development |             1,832 |               96 |        1,132 |           0 |           2,864 |
| Demo, development    |             1,952 |                0 |        1,916 |           0 |           2,308 |
| Rules, transfer      |             5,424 |              192 |        5,312 |           0 |           5,352 |
| Desktop, transfer    |             1,504 |                0 |        1,504 |           0 |           3,380 |
| Demo, transfer       |             2,340 |                4 |        2,328 |           0 |           2,944 |

The guarded change lost no marked units and covered no new unmarked
units in these pools. The 3,456 clean inputs per pool had identical
output to baseline. Clean alarms remained high, including 1,312 on
desktop transfer and 1,228 on demo transfer. The number of changed
outputs includes cases where a keyed replacement took the place of
a model guess. A coverage gain does not establish correct type.
The four remaining demo transfer failures used the same parent,
`context:`, and the same bare field, `street=Silver Lane`, across
four line breaks. The 192 remaining rules failures in each pool used
two bare multiword fields. See the [boundary study](bare-lines.md).

### A new detection can introduce a preserve rule

The first candidate kept the original field and allowed the scanner
to find another assignment at the first nonblank position of the next
line. All 384 original sensitive continuations still had identical output.
An [older test](../../tests/context.test.ts) caught a counterexample.

```text
password:
  id=alice
```

The password detector claimed the entire token. The added interpretation
of `id` protected `alice` as a database ID and left only `id=` masked.
The [follow-up controls](../../scripts/studies/empty-lines.ts) cross
eight values with the same four parents, three separators and four
line breaks. On each pipeline, the first candidate newly exposed 2,688
marked units in 336 of 384 documents. Seven values account for all
336 cases. None counted as a whole miss. Hostnames in the fake namespace
can cause a similar failure through fake recognition.

The [accepted scanner](../../src/core/detect/keyContext.ts) skips
a redundant second interpretation when the active detector already
covers the entire bare token and the second field would add no coverage.
A child extending beyond the token can still supply missing text. Both
sets of 384 sensitive continuations retained the original output on
all three pipelines. Both candidates produced identical output on the
two 11,520-row pools. Only the added preserve controls distinguished
them among the four panels. The controls were written after a failure
and measure a mechanism. They cannot establish its frequency.

### Earlier regression suites

We screened 23,684 multiline rows per backend across the 55 earlier
suites, selecting an assignment separator before a line break. The
four changed terminal cases on each backend came from the same
synthetic field under a Git heading. One added four unmarked source
units to the replacement range, a terminal style reset. It counts
as one new touched control. The engine preserved the escape sequence
in the output. No additional visible text changed outside annotations
and no marked offset lost coverage. The remaining changes, two desktop
and four demo heading outputs per runtime, changed pseudonyms with
the same coverage. This is a focused screen, separate from a complete
replay.

### Reproduction

Use the [paired runner](../../scripts/studies/paired.ts) at `091e666`
with `src/core` and `leshy.config.ts` archived into directories under
the repository from `7510588` and `091e666`. Compare `rules`, `wasm`
and `demo-wasm` on `empty-lines`, `empty-lines-transfer`,
`continuation-values` and `continuation-preserve`. For example,

```sh
node scripts/studies/paired.ts wasm empty-lines-transfer .benchmark/before .benchmark/after
```

Use the first gold span for incomplete and whole counts. Group rows
by the fields of the fixture ID. Compare the output, corpus and
prediction digests on the all rows. For the discarded rescan, omit
the `coveredContinuation` check in the candidate. Keep the matched
parent. See the [focused tests](../../tests/empty-assignment.test.ts)
for detector toggles, user choices, field syntax and the progress
check for 200 consecutive assignments.
