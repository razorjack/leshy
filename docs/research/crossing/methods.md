# Reproducing the crossing study

Use the engine from `0740c6e` and study code through `c449198`.
The original five policies were frozen at `607b294`. We inspected
results before adding the repeat suite, the guarded alternative and
then the display alternative. Each rerun reproduced the earlier
policy rows and ordered changes exactly. Treat these as exploratory
comparisons. We did not open a new independent evaluation panel.

## Inputs and measurements

The [boundary suites](../boundaries/README.md) supply 29,376 inputs.
The two [name panels](../extension/methods.md) add 11,904. The
[reset series](../../../scripts/studies/crossing-cases.ts) adds
2,304, and the [repeat stress test](../../../scripts/studies/crossing-repeat.ts)
adds 512. The 15 earlier development and challenge suites used native
ONNX. The December panels, name panels and both new captures used
GLiNER X-Small with six WebAssembly threads in Node. Accuracy runs
shared an M1 Pro. No speed claim follows from these runs.

[Trace](trace.csv) reports annotated people. The original and aligned
readings use the same logits. For an exact aligned prediction,
[slotMap](../../../scripts/studies/crossing-trace.ts) finds the endpoints
among words emitting tokens and looks up the same indices in the full
word list. A mapped prediction requires the same detector, score and
reconstructed bounds in the ordinary predictions. We skip the index
check on condensed or multi-window inputs. In the subset with partial
coverage and exact aligned endpoints, `sameRaw` requires the final
crossing to retain an original detector, type, score and bounds.
`slotVerified` also requires the reconstructed indices. The
[stage ablations](../../../scripts/studies/crossing-stages.ts)
use the frozen engine. A local prediction overlaps the original final
crossing interval. For each intervention we check whether that exact
range and type reappear. The first observed stage is recorded before
and after removing local predictions.

[Score](score.csv) compares each policy against the unmodified engine.
Use `format=all` once per suite and one salt at a time. The reset and
repeat subsets partition their totals. Salt 0 is the public benchmark
default and salt 1 is the second [extension salt](../extension/methods.md).
Each [replay](../../../scripts/studies/crossing-screen.ts) checks input
digests and source slices. It verifies the default baseline against
ordinary scrubbing for every active input and every 97th row.
[Digests](digests.csv) cover ordered per-document change records,
including both output hashes. Only changed groups have a digest.

- The [policies](../../../scripts/studies/crossing-policy.ts) apply to
  styled documents and unlinked, unvalidated semantic person spans.
  The first four require a unique crossing aligned person match with
  equal detector and score, no competing overlap, the original
  prediction intact and no intervening newline. Equal scores alone
  cannot establish a shared score cell.
- `move` replaces the old range, `union` retains both ends, `known`
  moves only after a separator and a positive name check, and `trim`
  moves only the left edge past the separator. `pipe` needs no aligned
  prediction. `guarded` checks competing spellings for a single person
  token. [Display](../../../scripts/studies/crossing-display.ts) copies
  a leading pipe, box divider, comma, semicolon or colon with horizontal
  whitespace before a letter. It keeps the original pseudonym and
  checks recomputed leftovers and collisions against shortened text.
- [Coverage](../../../scripts/studies/extension-measures.ts) includes
  every annotated type. Partial means some but not all visible letters
  or digits were masked. Repaired means full coverage after a partial
  miss. Units are UTF-16 offsets. Damage and restoration count visible
  unmarked units separately. `changedFake` counts moved ranges and
  `churn` counts fixed ranges whose fake or type changed.
- `completedPerson` and `otherRole` count rightward extensions ending
  with the exact bounds of a marked person or another type respectively.
  A suggestion is one proposed tail beyond the old right edge. Useful
  means the tail overlaps a marked unit. It need not fix a whole name.
  Mixed tails include unmarked text too. These counts describe potential
  review items before any user action. No review UI was tested.
- [Edits](edits.csv) compare the first output line and all its
  replacement records while changing only the second input line.
  Each comparison starts with a status message. Alternatives add
  another person, repeat the given name or repeat the full name after
  a colon. Each pair uses fresh inference captures for both inputs.

## Commands

Use Node 24.18.0, the root install and local GLiNER X-Small assets.
Run from the root in Bash. Keep all intermediate files local. Set
`B` to the [boundary captures](../boundaries/README.md#reproduction),
`N` to the [name captures](../extension/methods.md#reproduction),
and `DEC20` and optionally `DEC21` to the respective
[paired captures](../coordinates/README.md#verification-and-reproduction).
The private December 21 case file is also required in
`LESHY_SEALED_PANEL` for the sealed rows only.

```bash
set -eu
mkdir -p .benchmark
study=crossing-$(date +%s)
d=.benchmark/$study
mkdir "$d"
mkdir "$d/display" "$d/final" "$d/results"
export LESHY_LOAD=shared
run_study() {
  local name=$1
  shift
  LESHY_RUN="$study-$name" node --import ./scripts/record-timing.ts "$@"
}
run_study reset scripts/studies/crossing-capture.ts "$d/reset.jsonl"
run_study repeat scripts/studies/crossing-repeat.ts "$d/repeat.jsonl"
screen() {
  local name=$1 source=$2
  shift 2
  run_study "screen-$name" scripts/studies/crossing-screen.ts "$source" "$d/display/$name" "$@"
}
screen dev "$B/dev.jsonl" shift-short pilot painted transfer
screen broad "$B/broad.jsonl" incidents develop history terminal variable
screen challenge "$B/challenge.jsonl" challenge
screen caption "$B/caption.jsonl" captions
screen pair "$B/pair.jsonl" pairs
for suite in palette tails locations; do screen "$suite" "$B/$suite.jsonl" "$suite"; done
screen independent "$DEC20" independent
if [[ -n ${DEC21:-} ]]; then screen sealed "$DEC21" sealed; fi
screen reset "$d/reset.jsonl" reset
screen repeat "$d/repeat.jsonl" repeat
for author in incidents clients; do
  screen "names-$author" "$N/$author.jsonl" "names-$author"
done
for suite in reset incidents clients; do
  file="$N/$suite.jsonl"
  if [[ $suite == reset ]]; then file="$d/reset.jsonl"; fi
  LESHY_CROSSING_TRACE=1 run_study "stages-$suite" --import ./scripts/studies/coordinate-hooks.ts \
    scripts/studies/crossing-stages.ts "$suite" "$file" > "$d/final/$suite-stages.csv"
done
run_study edits scripts/studies/crossing-edits.ts "$d/repeat.jsonl" > "$d/display/edits.csv"
```

For the optional worker comparison use a study directory whose basename
contains only lowercase letters, digits and hyphens. The
[worker build](../../../scripts/studies/crossing-build.ts) uses the
[extension harness](../../../e2e/extension-check.ts) and its worker
filename inside a fresh desktop copy. Each worker warms up once and
keeps its window cache. Run with the Electron test dependencies.

```bash
app="$d/desktop"
mkdir "$app"
git archive HEAD | tar -xf - -C "$app"
ln -s "$PWD/node_modules" "$app/node_modules"
mkdir -p "$app/public/models"
cp -R public/models/gliner-x-small "$app/public/models/"
(cd "$app" && npm run desktop:build)
node scripts/studies/crossing-build.ts "$study" "$N"
unset ELECTRON_RUN_AS_NODE
run_study worker e2e/extension-check.ts "$study" "$d/worker.json" incidents clients
```

Finally [assemble the aggregates](../../../scripts/studies/crossing-report.ts).
Omit the sealed rows from the reference files for a public-only replay.
The worker report is optional.

```bash
node scripts/studies/crossing-report.ts "$d" "$d/results"
for file in "$d/results"/*; do
  reference="docs/research/crossing/${file##*/}"
  if [[ -z ${DEC21:-} ]]; then
    grep -v '^sealed,' "$reference" | diff -u - "$file"
  else
    diff -u "$reference" "$file"
  fi
done
```
