# When a service or command can also be a name

A trace can contain `notify("Open Table", "Cache Worker")`. A developer
may need both strings intact. If the same document also declares
`company="open table Ltd"`, the first argument may identify the business.
We tested how well Leshy changes its decision when the evidence changes.

[All paired results](service-pairs.csv) · [Field order](service-order.csv) · [Four-context checks](service-masks.csv) · [Built workers](renderer.csv)

## What changed

We compared the shared engine at `04a752c` with `1a00b6f` in two steps.

- `04a8bf4` recognizes a service and a command together in selected calls,
  changes, assignments, events and aligned table rows. The
  [filter](../../src/core/detect/controlLabels.ts) runs after repeated
  names have been resolved. It checks for uses outside the identified
  labels before suppressing a detection. A complete technical phrase
  in a vendor, supplier or customer field can itself identify a business.
  Parentheses around a company with a legal suffix remain visible.
- `1a00b6f` handles either order of the role and action fields, including
  a single intervening numeric counter. The [pair matcher](../../src/core/detect/servicePairs.ts)
  requires complete values. It cannot skip an arbitrary string or another
  JSON object to join two fields.

Both changes keep the model files, thresholds, salt derivation and Faker
version fixed. **Replacement values can change** when the engine selects
different source spans or types. A business without supporting evidence
can still look exactly like a service. A legitimate technical value in a
commercial field can still be masked.

## Two confirmation sets

The [generator](../../scripts/studies/service-pairs.ts) creates 1,470
service-pair documents and 336 field-order documents per split. We used
the first development split to select the initial rules. We froze that
engine before measuring the first confirmation set. The second experiment
used different words and independently varied field order on its own
development split. We froze the revised matcher before measuring its new
confirmation results. We reran the first comparison as a regression check.

| WebAssembly pipeline   | Confirmation set | Clean documents changed | Unsafe documents | Extra UTF-16 units masked |
| ---------------------- | ---------------- | ----------------------: | ---------------: | ------------------------: |
| Desktop GLiNER X-Small | Pairs            |         147 → 20 of 180 |  14 → 0 of 1,290 |            12,183 → 4,743 |
| Desktop GLiNER X-Small | Order            |            23 → 0 of 48 |     0 → 0 of 288 |               1,076 → 533 |
| Demo Newmean Small     | Pairs            |           85 → 0 of 180 | 137 → 0 of 1,290 |             5,067 → 1,636 |
| Demo Newmean Small     | Order            |            24 → 0 of 48 |     0 → 0 of 288 |               1,134 → 368 |

The [scorer](../../scripts/climb/score.ts) distinguishes exposed identifying
text from missed separators. On the two confirmation sets the desktop
covered every annotated unit. The demo missed two whitespace units in
the pairs set. To check their category, subtract the union of replacement
intervals from each gold interval and count remaining characters matching
`/\s/u`. The desktop still touched a designated control in 300 sensitive
pairs documents and the demo in 133. An exact boundary and the right type
are additional requirements for an exact entity match.

For the [four-context check](../../scripts/studies/service-score.ts), we
grouped 720 of the pairs documents into 180 sets. Each set starts from
the same input. It occurs alone, with an unrelated person's name, with
the service declared as a company, and with the command declared as a
company. A set passes only when **every** document covers all and only
the annotated source offsets, including the appended field. We ignore
type and replacement spelling for this check. On confirmation, the
desktop passed 158 sets, up from 33. The demo passed 180, up from 90.
Rules alone also passed 180, but still left identifying text in 80 other
confirmation documents. The four-context check excludes the cases that
substitute a person's name or add a legal suffix inside the original record.

Each order set varies six triples of values, two serializations, two
directions, two counter positions and seven identity conditions. The
[order comparison](service-order.csv) isolates the second change. The
first engine still changed 22 of 48 clean order confirmation cases on
desktop and 21 on the demo. This test has few independent vocabulary
choices. The same generator defined both splits, and both were visible
during rule development. At
`1a00b6f`, [isServiceAction](../../src/core/detect/servicePairs.ts) accepts
all ten confirmation pairs and all six order confirmation pairs. The
matcher also includes confirmation layouts such as `sendAction` and
`forwarded to … for approval`. Freezing the engine before scoring protects
against tuning on those outputs, but the results do not establish transfer
to unseen words or layouts. Test those two factors separately with cases
written independently after the engine is frozen.

In the later [crossed comparison](service-cross.md) the two pipelines
cleared no clean alarms when any one of the service, command or layout
came from a set deliberately outside the matcher.

## Regression checks

The [earlier suites](timestamped-logs.md) contain 383,021 cases per
backend, including 82,705 clean inputs. We verified all 255 previous
corpus, prediction and output digests and the corresponding starting
counts before comparing results. These cases have been reused in earlier
research and tuning.

| WebAssembly pipeline | Clean documents changed | Unsafe documents | Previously covered units lost |
| -------------------- | ----------------------: | ---------------: | ----------------------------: |
| Desktop              |         19,657 → 15,010 |  22,287 → 21,125 |                             0 |
| Demo                 |          11,642 → 8,518 |  58,962 → 57,197 |                             0 |

The older service and UI suites account for 3,934 of the 4,647 cleared
desktop false alarms. On the 600 documents from [edition one](../evaluation/v1/README.md)
(the `fresh` rows), the desktop result digest stayed identical. Under
the current audit scorer, demo unsafe documents fell from 103 to 101.
The demo still changed 30 clean documents. The improvements are
concentrated in the formats studied here.

With both new development and confirmation sets, we checked 386,633
documents on each of five backends. These 1,933,165 paired comparisons
reuse the same synthetic inputs across backends. Summing `differentOutputs`
in the [paired results](service-pairs.csv) gives 32,344 comparisons with
changed output (1.67%). Desktop WebAssembly changed 7,384 outputs across
14 of 55 suites. The
[offset comparison](../../scripts/studies/coverage-delta.ts) found no newly
unsafe document, no newly changed clean document, no previously covered
annotated unit exposed, and no new masking outside annotated spans.
Cases specified only by forbidden fragments contribute integrity checks
instead of offset counts. The second change left all 53 earlier suites'
output digests unchanged.

Both built workers reproduced the final WebAssembly output digests on
both confirmation sets. The native desktop run differed from Electron
on nine replacement lists in the pairs set, despite matching counts of
clean alarms and unsafe documents. The other three native comparisons
matched their respective workers. We also verified all 41 CSV fields
with fresh predictions on the first confirmation set for all five
backends and on the order comparison for both WebAssembly backends.

## Reproduction

Use the [local model setup](shipping.md#reproduction), pinned Node and
[paired runner](../../scripts/studies/paired.ts). The engine comparison
shares one set of predictions per input. The [CSV definitions](precision.md#reading-the-csv)
include counts of offsets gained and lost, false alarms, and damage to
controls in mixed documents.

```sh
for rev in 04a752c 04a8bf4 1a00b6f; do
  dir=".benchmark/service-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
LESHY_LOAD=unknown LESHY_RUN=pairs-desktop-check \
  node --import ./scripts/record-timing.ts scripts/studies/paired.ts \
  wasm service-pairs-confirm .benchmark/service-04a752c .benchmark/service-1a00b6f
```

Substitute any backend and suite from the CSV and change the run ID.
For the order comparison use `04a8bf4` as the baseline. For the grouped
counts use `before.services` and `after.services` with `service-pairs`
or `service-pairs-confirm`. A document can have both extra masking and
missing coverage.

The [notebook](observations.md#an-unrelated-name-removed-every-remaining-false-alarm-on-a-service-record)
explores why appending a separate name can change the original record.

For the [renderer setup](../development.md#test-the-renderer) build
`1a00b6f` with `npm run desktop:build` and `npm run demo:build`. Use both
`desktop` and `demo` with `--service-pairs-confirm` and `--service-order-confirm`.

```sh
unset ELECTRON_RUN_AS_NODE
LESHY_LOAD=unknown LESHY_RUN=pairs-desktop-worker \
  node --import ./scripts/record-timing.ts e2e/renderer-study.ts desktop --service-pairs-confirm
```

The [timing protocol](timing.md) classifies these overlapping runs as
shared. We drew no conclusions about speed.
