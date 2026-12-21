# Reproducing the separator validation

The [decision criteria](../separator-protocol.md) were committed at
`179d6cb` before the two authors supplied cases. Each author worked in
a fresh context with instructions to avoid the repository and the other
panel. They used the same model family. Access was restricted by
instruction, without a filesystem barrier. They shared a task description
and the [rendering code](../../../scripts/studies/separator-cases.ts)
applies the same transformations to both sets of templates. The authors
supplied the [infrastructure](../../../scripts/studies/separator-infra.json)
and [product](../../../scripts/studies/separator-product.json) layouts
and names independently. The complete design was frozen at `72e232c`
before inference. The candidate stayed fixed throughout.

## What counts as a failure

Each layout has a person and a technical control. Each receives the
same 16 two-part names. Two more conditions use the person layout
with the parts inverted around a comma or separated by a vertical bar.
Both treat the entire display string as private. This tests a policy
choice. A comma inside an inverted name need not identify someone
on its own. A control assigns the same words to a nonpersonal role.
No human adjudicated these labels.

The six renderings are plain text, whole-block color, that block with
a trailing line appended, a colored trace prefix, a colored target and
color on the first token. The last rendering includes the reset inside
the annotated range. Each panel has 24 × 16 × 4 × 6 inputs. The
[tests](../../../tests/separator-validation.test.ts) pin their hashes
and check uniqueness across panels. Repeated layouts, spellings,
renderings and salts are related observations.

The original pipeline uses GLiNER X-Small with the shipping offsets.
[Capture](../../../scripts/studies/separator-capture.ts) uses the
paired decoder but saves only the original predictions. Both sides
share those predictions. The [frozen policy](../../../scripts/studies/crossing-policy.ts)
requires a styled document and an unlinked, unvalidated semantic
person span. Its first character must be a vertical bar, box-drawing
vertical line, comma, semicolon or colon, followed by horizontal spaces
or tabs and then a letter. [Replay](../../../scripts/studies/separator-replay.ts)
generates the original fake before [restoring the prefix](../../../scripts/studies/crossing-display.ts).
It checks the original against ordinary scrub on every changed input
and every 97th input. It asserts the fake, detector, type, leftovers
and reconstruction of source and output from their separate ranges.

Each CSV has two salts, 0 for the default and 1 for
`extension-validation-2`. Read `all` once per salt. Roles, formats
and layouts are three separate partitions. The `changed` row restricts
the sample to documents with different output. Read each column as follows.

- `frames` and `names` count distinct affected layouts and input name
  indices. The two `lost` variants restrict that count to coverage losses.
- `external` counts restored prefixes outside the annotation and
  `internal` counts prefixes overlapping it. These are occurrences.
  `restored` and `lost` count visible unmarked and marked UTF-16 units
  respectively. `letters` counts released Unicode letters or numbers.
- `whole` and `partial` describe baseline coverage of identifying letters
  and numbers. `literal` checks the full visible string in output.
  The [desktop scorer](../../../scripts/studies/desktop-choice.ts) also
  checks unsafe documents and alarms. JSON checks strip styling and
  the test wrappers, then parse the record and any stringified object
  in a top-level field. Other formats have no general syntax parser.
- `baselineEdit` compares the output prefix and replacements between
  the colored block and its appended version. `newEdit` counts pairs
  stable only in the original. `resolvedEdit` counts the reverse.
- For each moved range, send three independent requests on the original
  input. Keep the old text, keep the displayed text, or explicitly
  redact the displayed text. A Keep fails if any replacement still
  touches the shortened selection. `newKeepFailed` requires a successful
  original action and a failed candidate action. `ownerKeepFailed`
  supplies the old text to the candidate as a diagnostic. Redact must
  cover the selection with a manual replacement.
- `directDifferent` compares the retained fake with a fresh generation
  from the shortened span alone. This removes other spans and their
  collision state too. The worker report counts distinct shortened
  strings with multiple fakes across documents at a fixed salt.

## Commands

Use the repository Node version, root dependencies, local GLiNER
weights and the Electron test dependencies. Use the validation
revision for the harness and the original commit for the desktop
build. The production engine is unchanged between them. Use a fresh
directory because captures and summaries refuse to overwrite data.
The [timing protocol](../timing.md) applies. These shared-load runs
support correctness checks only.

```bash
set -e
study=separator-reproduction
d=.benchmark/$study
mkdir -p .benchmark
mkdir "$d"
run_separator() {
  local name=$1
  shift
  LESHY_LOAD=shared LESHY_RUN="separator-$name" node --import ./scripts/record-timing.ts "$@"
}
for author in infra product; do
  run_separator "$author" scripts/studies/separator-capture.ts "$author" "$d/$author.jsonl"
  run_separator "replay-$author" scripts/studies/separator-replay.ts "$author" "$d"
  diff -u "docs/research/separator-validation/$author.csv" "$d/$author.csv"
done
app="$d/desktop"
mkdir "$app"
git archive 896c81a | tar -xf - -C "$app"
ln -s "$PWD/node_modules" "$app/node_modules"
mkdir -p "$app/public/models"
cp -R public/models/gliner-x-small "$app/public/models/"
(cd "$app" && npm run desktop:build)
node scripts/studies/crossing-build.ts "$study" --worker-only
unset ELECTRON_RUN_AS_NODE
run_separator worker e2e/extension-check.ts "$study" "$d/worker.json" separator-infra separator-product
node scripts/studies/separator-report.ts "$d" > "$d/report.json"
diff -u docs/research/separator-validation/worker.json "$d/report.json"
run_separator clicks e2e/separator-keep.ts "$study"
npm run test -- tests/separator-validation.test.ts tests/separator-results.test.ts
```

The [Electron comparison](../../../e2e/extension-check.ts) warms each
worker once and keeps its normal cache. The [experimental build](../../../scripts/studies/crossing-build.ts)
copies the prefix inside the output loop. The comparison covers all
changed default-salt inputs, edit partners, undo and the three correction
requests per moved range. [Report assembly](../../../scripts/studies/separator-report.ts)
reconstructs the request order and checks the ordered output hashes
against replay. Only aggregates and hashes are versioned.

The [click test](../../../e2e/separator-keep.ts) loads the first colored
rollout example in a fresh Electron profile and clicks the replacement
and the table action separately. It repeats both actions in a disposable
copy with the experimental worker. It asserts the observed regression
so a successful test means the failure reproduced. The baseline
process stalled during shutdown after both baseline assertions and was
sent a termination signal. Both candidate checks then completed and
the runner exited successfully. The [session test](../../../tests/separator-validation.test.ts)
exercises Copy and Copy and Clear with a stub worker using a constructed
prediction and a mock clipboard. No test writes to the system clipboard.

## Retrospective checks

After seeing seven successful Keep requests, we counted raw semantic
predictions whose start and end equal the shorter highlight
(`exactPrediction`), failed actions among those (`exactKeepFailed`),
and failures on external prefixes (`externalKeepFailed`).
`conflictingDocuments` counts changed documents where a moved range
shares its displayed string with a differently replaced span in the same
document. We reran replay from the same captures. Both request files
matched byte for byte and all original columns were equal.
