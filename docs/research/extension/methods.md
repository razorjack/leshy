# Validating single-name expansion

The [decision protocol](../extension-protocol.md) was committed at
`13215cb`. Two separate agents of the same model family wrote the
[operations](../../../scripts/studies/extension-incidents.json) and
[client](../../../scripts/studies/extension-clients.json) fixtures.
They had fresh contexts and instructions to avoid reading the repository,
prior research or each other's work. They shared a schema and received
different domains. This is independence of case authorship within that
setup. Both used the same agent runtime. Neither human adjudication nor
a technically enforced read barrier was part of the design.

The [generator](../../../scripts/studies/extension-cases.ts) and both
fixture files were frozen at `2f24113` before inference. The candidate
is the unchanged [extendKnown](../../../scripts/studies/boundary-policy.ts)
from `19ce53a`. No case was removed or used to tune the detector.

## Sampling unit and formats

Each author supplied 24 positive and control template pairs and 20
fictional names. Six names per author use no Latin letters. Sixteen
template pairs contain one occurrence per side and eight contain two.
The controls intentionally assign personal names to fonts, tools,
presets and other technical items. Their label follows the stated role,
not a claim that leaving every such string visible is safe.

Each template and name combination appears in six formats. The plain
body is unmodified. Block coloring surrounds the whole body. Edit adds
a newline and `retry=1` after that block. Prefix adds a colored DEBUG
label. Target colors the entire name. Inside colors the first word,
or the first code point of an unspaced name. Its reset lies inside the
annotation. The first four names per template also appear near word 225
in a longer colored log. Two overlapping windows are required there.
These 96 additional pairs per author are a targeted check.

Per author this gives 480 template and name combinations, 2,976 matched
document pairs and 3,968 marked mentions. Treat repeated mentions,
shared names, placements, salts and edits as related observations.
Use template counts alongside document counts. Exact input hashes were
distinct within and between authors. None matched a raw input digest
in the preceding [17 suites](../boundaries/README.md).

## Paired replay

[Capture](../../../scripts/studies/extension-capture.ts) runs the pinned
GLiNER X-Small assets using WebAssembly with six threads in Node.
The [paired decoder](../../../scripts/studies/coordinate-capture.ts)
checks the shipping decode against the same logits and then indexes only
words that emitted tokens. Both readings go through the ordinary window
and repetition logic. Plain predictions must agree. The candidate only
enlarges a single unlinked semantic person range strictly contained by
an unopposed aligned person proposal of equal score with a recognized
given name. It requires actual styling somewhere in the input. Equal
scores alone cannot guarantee common origin.

[Replay](../../../scripts/studies/extension-replay.ts) resolves the
original predictions first. A disposable copy of the generator accepts
those spans or the candidate spans. The script compares the original
result to the ordinary engine on every changed document and every 97th
row. It checks every input digest and the number of expanded ranges.
Salt 0 is the public benchmark default. Salt 1 is the fixed string
`extension-validation-2`. Both runs share detections and differ only
in replacement generation. Salt rows must never be added together.

The [measures](../../../scripts/studies/extension-measures.ts) distinguish
these outcomes.

- `whole` and `partial` describe original coverage of marked letters and
  digits, excluding SGR commands. `repaired` requires all of them to be
  covered after a partial miss. `lost` and `gained` compare individual
  marked UTF-16 offsets. `unsafe` and `afterUnsafe` use the existing
  desktop scorer, including literal collisions. `newLiteral` also
  checks visible substrings after removing styles from the output.
- `alarms` counts controls with replacements before the change.
  `damaged` counts newly replaced visible units outside annotations.
  `damagedControls` counts affected controls regardless of prior alarms.
  `invalid` counts original integrity failures. `newInvalid` and
  `styleFailure` check integrity and ordered style commands.
- `fixed` counts ranges with identical endpoints. `churn` checks their
  type and fake. `offTarget` counts expansions without an exact person
  annotation, including control cases and wrong entity types.
  `wrongFake` compares the expanded fake against generating the same
  complete visible string as a person in isolation. That reference
  checks generation separately from the correctness of the type.
- `newRepeat` and `newEdit` flag newly different sequences of relative
  visible endpoints, replacement types or fakes for the same name within
  a document or across the block and its edit. `newConflict` compares
  fakes for exact fully replaced repeats. `resolvedRepeat` and
  `resolvedEdit` count discrepancies removed. Edit comparisons apply
  only to positives. The CSV attributes them to the edit row.
- `frames` and `names` count distinct templates and spellings with
  expansions within a panel. `repairedFrames` and `repairedNames`
  restrict those counts to repairs. Historical rows include only
  changed documents and do not compute these four counts.

## Reproduction

Use Node 24.18.0, the root install, GLiNER X-Small assets from
`npm run models:fetch` and the optional Electron test dependencies.
Run from the root in Bash. Study builds and per-document captures
belong under the ignored benchmark directory. All cases are synthetic.
The runs shared an M1 Pro with concurrent work. We make no speed claim.

```bash
set -eu
mkdir -p .benchmark
study=extension-$(date +%s)
d=.benchmark/$study
mkdir "$d"
export LESHY_LOAD=shared
run_study() {
  local name=$1
  shift
  LESHY_RUN="$study-$name" node --import ./scripts/record-timing.ts "$@"
}
replay() {
  run_study "replay-$1" scripts/studies/extension-replay.ts "$1" "$2" "$d/$1"
  diff -u "docs/research/extension/$1.csv" "$d/$1.csv"
}
for author in incidents clients; do
  run_study "capture-$author" scripts/studies/extension-capture.ts "$author" "$d/$author.jsonl"
  replay "$author" "$d/$author.jsonl"
done
```

For the separate historical audit, use the [short-shift capture](../boundaries/README.md#reproduction)
as `DEV` and the [December captures](../coordinates/README.md#verification-and-reproduction)
as `DEC20` and `DEC21`. Omit the final command without the private
December 21 file in `LESHY_SEALED_PANEL`. Neither new panel needs it.

```bash
replay old-shift-short "$DEV"
replay old-independent "$DEC20"
replay old-sealed "$DEC21"
```

The [worker build](../../../scripts/studies/extension-build.ts) compiles
a second worker into a disposable desktop copy. It attaches both
decodes to the same window cache entry and aborts on a missing paired
entry. The [Electron check](../../../e2e/extension-check.ts) compares
complete result digests for the shipping worker and that experimental
worker against their respective salt 0 replays. It includes all expansions,
both sides of every frame for the first name, and the block or edit
partner of every selected edit or block. After an edit it sends the
original block again. Each worker warms up once, processes sequential
requests and retains its window cache. A warning or fallback stops
the check. This exercises the worker without modifying production.
It does not cover concurrent cancellation, custom settings or packaging.

```bash
app="$d/desktop"
mkdir "$app"
git archive HEAD | tar -xf - -C "$app"
ln -s "$PWD/node_modules" "$app/node_modules"
mkdir -p "$app/public/models"
cp -R public/models/gliner-x-small "$app/public/models/"
(cd "$app" && npm run desktop:build)
node scripts/studies/extension-build.ts "$study"
unset ELECTRON_RUN_AS_NODE
run_study worker e2e/extension-check.ts "$study" "$d/worker.json" incidents clients
```

For historical parity pass the available `old-*` suite names instead of
the two authors, with a new destination file. Keep the same checkout
for the shell and the experimental worker.

Use the [report script](../../../scripts/studies/extension-report.ts) to
compare the ordered worker hashes against replay including all undos.

```bash
node scripts/studies/extension-report.ts "$d" "$d/worker.json" incidents clients
```

The report groups cases by template and name. Each such combination
is one cell across all formats and both roles. The recognized and other
strata partition names using the existing person-name predicate. The
non-Latin subset overlaps those strata. The `both` count is the number
of matched renderings with a repair and damage in its paired control.
The ordered historical output digest covers changed documents only.

## Diagnostic after scoring

The [trace script](../../../scripts/studies/extension-trace.ts) uses the
same fresh captures. For each partial label, read the columns from left
to right as cumulative conditions. On controls, locate the displayed
text from the paired positive in occurrence order. The aligned span must
match the complete label. Check overlap, containment, eligibility of
the original semantic person hit, score equality, name recognition and
finally actual expansion by the frozen policy. This order explains
eligibility for an exact repair and does not instrument the decoder.
The detailed output lists the exact expansions among these partial
labels. Cross-check their count against the replay's full expansion count.

```bash
run_study trace scripts/studies/extension-trace.ts "$d" > "$d/trace.csv"
run_study details scripts/studies/extension-trace.ts "$d" --expanded > "$d/expanded.csv"
diff -u docs/research/extension/trace.csv "$d/trace.csv"
diff -u docs/research/extension/expanded.csv "$d/expanded.csv"
```
