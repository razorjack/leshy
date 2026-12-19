# How Node prints a diagnostic record

## Protocol before evaluation

Use the engine at `ee883a3` as the baseline. The [producer](../../scripts/studies/node-records.ts)
executes Node's `Console.table`, `util.inspect`, error cause formatting
and JSON serializer. It uses a memory stream and synthetic data. An
explicit synthetic stack replaces the real call site. Pin the Node
version because the printed bytes and color sequences are observable
parts of the experiment.

Each split contains twenty identity sets, two sets of field names with
opposite column order, batches of one or two records and two roles.
A mixed record contains a person, a company, an email, a telephone
number and two technical controls. A clean record contains just the
controls. Use the same records across fourteen renderings.

- Print compact JSON, then add one to four nested JSON string layers.
- Inspect objects with and without colors, and as the cause of an error.
- Print a console table with and without colors. Also remove the top
  and bottom border from a plain table, serialize either table as a JSON
  field and inspect the colored table string as an error cause.

Locate the serialized form of each injected value, rejecting missing or
duplicate matches. Keep syntax and terminal escapes outside the marked
ranges. All 4,480 inputs are distinct. Fields and templates repeat.
Transfer changes identities and control combinations. Both splits share
the printer and were visible when preparing the study. Neither is an
independent sample of debugging activity.

On rules and both WebAssembly backends report complete and entirely
missed fields by type, exposed documents, newly uncovered and newly
masked source units, technical controls touched, clean documents changed
and failures to parse any previously valid JSON layer. Check whether
equivalent renderings give the same exact replacement as compact JSON
among fields with exactly one complete replacement in both. Report
comparability alongside agreement. Check structure separately from
coverage. A result can hide every marked field and still be unusable.
Reject a candidate on any new loss of marked coverage, new broken JSON
document or newly touched technical control. Inspect all other extra
unmarked replacements. Never pool repeated layouts as independent
evidence of real-world prevalence.

## Results through `4471394`

Each row compares 1,120 mixed and 1,120 clean documents, with 6,720
marked values and 6,720 technical controls. An incomplete document has
a marked source unit outside every replacement. The last column counts
individual controls touched on either kind of document. See the
[per-stage counts and digests](node-records.csv).

| Pipeline            | Pool        | Incomplete before → after | Changed outputs | Clean alarms before and after | Controls touched before → after |
| ------------------- | ----------- | ------------------------: | --------------: | ----------------------------: | ------------------------------: |
| Rules               | Development |                   572 → 0 |             658 |                             0 |                           0 → 0 |
| Rules               | Transfer    |                   572 → 0 |             658 |                             0 |                           0 → 0 |
| Desktop WebAssembly | Development |                   193 → 0 |             653 |                           463 |                   1,680 → 1,639 |
| Desktop WebAssembly | Transfer    |                   220 → 0 |             664 |                           524 |                   1,891 → 1,834 |
| Demo WebAssembly    | Development |                   417 → 0 |             613 |                           162 |                       665 → 630 |
| Demo WebAssembly    | Transfer    |                   373 → 0 |             636 |                           235 |                       913 → 862 |

The older [regression panel](shipping.md#regression-panel-through-4471394)
did not contain a single table with these box characters. On the new
panel, no stage lost marked coverage, newly covered an unmarked unit,
introduced a clean alarm or newly touched a technical control. Many
commands and failure messages were already changed. Complete coverage
on this printer and these schemas gives little evidence about free text.

### Four changes with different effects

1. **Tables** (`9ffe081`). A recognized header, a matching separator
   and complete rows supply field names. On the transfer pool this
   repaired 182 desktop, 308 demo and 480 rules-only records out of
   480 mixed table records. An earlier attempt to trim predictions
   before resolution damaged seven unmarked units and one additional
   technical control on desktop development. We trim syntax after
   overlap resolution. A model overhang could also leave a single
   quote as a separate replacement.
2. **Colored email** (`b5ea9d9`). In colored inspection output and
   the two serialized colored tables, the color suffix and opening
   quote could become part of the email. Each pool had 120 exact
   replacements out of 360 on each backend before this change and
   360 afterward. The number of incomplete documents stayed at zero
   in these forms after the table fix.
3. **Nested records** (`00dda5c`). With rules alone, one and two JSON
   wrappers each left six mixed records incomplete per pool. Three
   wrappers left zero and four left all 80 incomplete. Decoding too
   far turned an escaped quote in a company into a field boundary.
   Stopping too early hid the fields. We scan valid payloads one layer
   at a time, retaining the permissive scan for partial records. All
   previously produced JSON parsed, yet the desktop model had changed
   keys in 40 development and 46 transfer documents. Preserving known
   schema keys repaired all these changes. The test compares key lists
   and required wrapper structure. Other changes to values can pass.
4. **Derivation** (`4471394`). After coverage was complete, only 114
   of 120 exactly comparable companies matched their compact pseudonym
   at each of depths three and four, per backend and pool. Removing
   complete wrappers [before deriving a fake](../adr/0002-consistency-derivation.md#nested-json-strings)
   restored all 120. The six cases repeat one quoted name in each pool.

All exactly comparable values agreed with compact JSON at the final
stage. Each kind has 1,680 observations including the compact reference.
All were comparable for rules and desktop. On the demo, 1,664 people
and 1,661 companies were comparable in development, 1,656 and 1,669
in transfer. All email and phone values were comparable. A covered
field can still be split across replacements or included in a larger one.

### Reproduction

Use the pinned Node version, verified model assets and the
[timing protocol](timing.md). The working tree must contain the
[producer](../../scripts/studies/node-records.ts) and
[paired runner](../../scripts/studies/node-study.ts) at `4471394`.
The original runs cached synthetic predictions per backend and split
and verified the input and prediction digests before each replay.
A direct comparison of the two endpoints reproduced all final output
digests. The stage CSV stores the four digests on the `json` row of
each group. Sum neither changed outputs nor repaired documents across
stages to estimate the endpoint difference.

```sh
for rev in ee883a3 9ffe081 b5ea9d9 00dda5c 4471394; do
  dir=".benchmark/node-study/$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
for backend in rules wasm demo-wasm; do
  for pool in development transfer; do
    LESHY_LOAD=shared LESHY_RUN="node-$backend-$pool" \
      node --import ./scripts/record-timing.ts scripts/studies/node-study.ts \
      "$backend" "$pool" .benchmark/node-study/ee883a3 .benchmark/node-study/4471394
  done
done
```

Substitute adjacent revisions for each stage. The timing runs shared
the machine with other jobs and make no speed claim.

## Delimiters after resolving a field

Counts of covered fields, exact source spans, comparable pseudonyms,
clean alarms and controls touched all stayed constant in a [follow-up
comparison](node-delimiters.csv). Yet the desktop pipeline restored
808 unmarked UTF-16 units across 184 development records and 758 across
172 transfer records. The demo restored 36 across 18 in each pool.
Rules alone did not change. No marked or additional unmarked unit
changed in the opposite direction.

On colored inspection output, the model could include an opening quote
in a name and a comma in a color reset. Recovering the name on the
visible line left a one-character detection on each side. Individually
replacing those characters inserted two extra pseudonyms. Similarly,
a prediction spanning two table headings could leave a box divider
as the only surviving part after resolution. Preserve separators on
the recognized header line, and discard single unvalidated delimiter
fragments only at the positions of styled, quoted fields. Unrecognized
headings can still be identities. See the [regression cases](../../tests/box-tables.test.ts).

Repeat the paired commands above from `4471394` to the revision that
adds this section. The CSV includes all fourteen formats. Digests on
the compact JSON row cover the entire split. The same producer and
control vocabulary limit the comparison.

We also screened the 25,296 records with raw or serialized color
sequences in the older 55-suite panel. Only `terminal-confirm` changed.
On desktop WebAssembly the fix restored one unmarked unit in each of
98 documents, clearing 40 clean alarms and 22 mixed control violations.
Demo WebAssembly changed two outputs and cleared one clean alarm.
The native desktop and demo changed 96 and two respectively. No marked
coverage was lost on any of the five configurations. These are legacy
regression rows. To repeat, use the same two revisions with
`scripts/studies/paired.ts` and the suite `terminal-confirm`.
