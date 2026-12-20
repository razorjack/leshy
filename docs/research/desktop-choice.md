# Should Nym Small replace GLiNER X-Small on desktop?

## Decision protocol · December 20, before the comparison

Use `f36b103` as the current baseline. GLiNER uses the shipping desktop
configuration. Compare Nym Small with its [December 17 policy](../../scripts/climb/target.ts)
and the [later candidate](../../scripts/race/tracks/nym.ts) from trial 147.
Keep the model files fixed. Verify input and output digests and report
failures. Never treat a failed inference as a successful rules-only scan.

First revisit the [December 17 comparison](../comparison/README.md)
on the same 2,304 documents. Check the original engine against the
published results. Separate changes to shared processing from changes
to Nym's policy by running both policies on the current engine. These
are known examples. Use them for diagnosis and the article only.

On development, examine new whole misses, lost positions, damage to
technical content and integrity failures. Test proposed changes against
neighboring controls. Keep the two campaign final sets closed. Freeze
the candidate and scoring before scoring fresh cases. Count source
incidents separately from representation variants. Record who could
see the fixtures. A new synthetic collection by the same author does
not substitute for independently authored evidence.

Require zero inference or integrity failures. Compare whole occurrences
first, then documents with identifying text remaining, partial disclosures,
clean alarms and damage to mixed inputs. Report newly exposed and newly
protected values separately. A net win cannot excuse an unexplained
recurring exposure. Require at least comparable protection and a clear
preservation benefit on fresh incidents before recommending a switch.
Confirm in the built desktop worker, including long logs and revisions.
Follow the [timing protocol](timing.md) and require a quiet comparison
of startup, interactive latency and memory before changing the default.

For the article, test whether the ordering changes on the same fixtures
with the same scorer. A ranking change across two different corpora
alone cannot answer this question. Compare the pipelines as implemented,
without attributing the difference to weights alone.

## Reproducing the paired runs

Use the pinned Node version, [benchmark assets](../evaluation/climbing.md#start-a-session)
and the [local Electron test setup](../development.md). Keep all inputs
synthetic. Use a new directory per code revision, model or configuration.
The study runner validates each batch against its fixture and prediction
digests. Those checks cannot tell whether an old cache used the right
code. Keep the run recipe, hashes and [load records](timing.md) together.

For native Node, collect both sets of predictions once. Replay `gliner`
(shipping policy), `original` (December 17 Nym) and `nym` (trial 147).
The following commands use the historical corpus. Substitute a suite
from the [registry](../../scripts/studies/desktop-choice.ts) to repeat
on other panels. Set the load classification for the actual machine.

```sh
study=choice-replay
dir=".benchmark/$study"
suite=history
export LESHY_LOAD=unknown
runDesktopStudy() {
  LESHY_RUN="$study-$1" node --import ./scripts/record-timing.ts "${@:2}"
}
runner=scripts/studies/desktop-replay.ts
runDesktopStudy "cache-$suite" "$runner" "$dir/$suite" "$suite" collect
for pipeline in gliner original nym; do
  runDesktopStudy "$pipeline-$suite" "$runner" "$dir/$suite" "$suite" "$pipeline" "$dir/$pipeline-$suite.json"
done
node scripts/studies/desktop-report.ts "$dir/gliner-$suite.json" "$dir/nym-$suite.json"
```

For Electron, build a disposable copy of the desktop shell at the
recorded engine revision, then add a separate Nym study worker to that
copy only. It shares the tokenizer alignment, overlapping windows,
name recovery and policy with the native experiment. It uses local
WebAssembly and a startup check. The study sends sequential revisions
with default settings. It does not implement detector overrides,
cancellation or the production fallback path. The GLiNER runs use the
unmodified shipping worker. A fallback or worker error stops the run.

```sh
app="$dir/desktop"
mkdir -p "$app"
git archive f36b103 | tar -xf - -C "$app"
ln -s "$PWD/node_modules" "$app/node_modules"
cp -R public/models "$app/public/"
(cd "$app" && npm run desktop:build)
node scripts/studies/nym-build.ts "$study"
unset ELECTRON_RUN_AS_NODE
for model in gliner nym; do
  runDesktopStudy "electron-$model-$suite" e2e/desktop-choice.ts "$study" "$model" "$suite" "$dir/worker-$model-$suite.json"
done
node scripts/studies/desktop-report.ts "$dir/worker-gliner-$suite.json" "$dir/worker-nym-$suite.json"
```

Read each paired report from the first pipeline to the second. New
whole misses and recoveries refer to individual annotated occurrences.
Newly unsafe documents and resolved documents include partial exposures.
A recovered whole miss may still leave a fragment. A clean alarm means
any replacement on an unmarked document. Lost and gained positions are
UTF-16 units. Damage and restoration exclude terminal style sequences.
The [scorer](../../scripts/studies/desktop-report.ts) counts inference
failures and invalid results separately. Only valid pairs contribute
to transition counts. Exclude fragment-only regression probes from
offset and clean counts.

## Development experiment · Quoted names

All five remaining whole misses on Nym's fixed development replay were
in JSON Lines. A generic field contained a name written in lower case,
upper case or with irregular spacing. Test whether title casing the
complete value helps. Ask Nym about the value alone, the full document
with only that value transformed, or require both to agree. Project
only an exact person prediction back to the original offsets. Limit the
probe to four candidate values per document. This tests additional
evidence, with the original predictions retained.

Run on the 6,496 development examples and a [new development
panel](../../scripts/studies/quoted-values.ts) of matched technical
phrases and names in four JSON layouts. Reject any variant that causes a
new clean alarm, loses a marked offset, increases damage or fails a scan
or integrity check. Require fewer whole misses on both panels. Do not
adjust the criterion or the lists after scoring. Any qualifying idea
still needs broader regression tests before it can join trial 147.
Keep the fresh comparison on the frozen desktop candidates.

```sh
for suite in quoted develop; do
  out="$dir/probe-$suite"
  runDesktopStudy "probe-$suite" scripts/studies/quoted-run.ts "$suite" "$out"
  for strategy in isolated contextual both; do
    node scripts/studies/desktop-report.ts "$out/unchanged.json" "$out/$strategy.json"
  done
done
```

## Fresh transfer check · Frozen before scoring

Use the Electron workers from `9787791`, with shipping GLiNER and
trial 147 Nym without the experimental cache or the quoted-value probe.
Run each on [12 new debugging scenarios](../../scripts/studies/desktop-incidents.ts)
crossed with 16 groups of fictional parties and paired technical controls.
These are 192 positive instances, 192 controls and six representations
of each, for 2,304 inputs and 2,784 annotated occurrences. Repeated
mentions count separately. The 12 scripts and 16 groups are reused.
I wrote the incidents with knowledge of the implementation after
freezing both pipelines. This is a same-author transfer test. Neither
campaign final is involved.

Score plain text, terminal color, a JSON string inside JSON, a Markdown
fence, a unified diff and actual Node `util.inspect` output. Use the
existing paired scorer. Also count positive instances that lose a whole
value in **any** representation and the number of layouts with a net
advantage in each direction. For each marked occurrence, check whether
it switches between completely exposed and at least partially covered
across representations. Show new losses and recoveries against plain
text. Inspect per-layout aggregates before interpreting pooled totals.
If a pipeline has errors or invalid outputs, keep the failure count
visible and exclude the affected comparisons from coverage claims.
Do not tune on these cases.

Node 24.18.0 fixture digest before inference is
`43aa269b6d2a1afa32346522394c526a72ac755c235926d58816befff1edb178`.

## Diagnostic interventions after opening the incident results

A clean change of representation asks what would happen if the user
removed terminal colors before pasting. Compare the ANSI rows with
their plain originals. Remove only SGR from the Node inspection rows,
keeping the exact quoting and line breaks. Score both workers again on
`plain-inspect`. This changes the input seen by every detector.

To separate the model input from the rest of the pipeline, run
[three native variants](../../scripts/studies/style-trials.ts) on the
colorized incidents and on records from Node. Give the model raw
text, give it only visible text, or supply both sets of predictions to
the resolver. Map visible offsets through the style commands. Always
pass the original input to the engine. Keep Nym's policy after
inference on the respective view. Compare exact masks, damage, clean
alarms, whole misses and preservation of the sequence of style commands.
Reject a candidate on a lost position, a new alarm or visible damage,
an integrity failure or a change to the sequence of commands. These
are post hoc diagnostics on known inputs. Keep the original incident
result intact. Do not select or tune on the output of this test.

## Worker timings

Run `edits` in a fresh Electron process and profile for each worker.
Use the desktop build at `fc51c0b` with its corresponding Nym study
worker. Run `gliner`, `nym-cache`, `nym`, then reverse that order.
Set `LESHY_SAMPLE_BASELINE=1` for a 15-second system CPU sample before
each launch. Retain the [timing records](timing.md), power and thermal
readings at the start and end, and all per-request durations. An idle
sample alone cannot establish that the full run was quiet.

This is a worker request round trip, including structured cloning.
Exclude app startup and the editor debounce. Warmup starts after
constructing the worker and includes its model probe. The renderer peak
includes the shell, inputs, and the runner's accumulated results, so
it cannot isolate model memory. Each of the 96 sequences begins with
`forget`, then an original log and five successive revisions including
undo. [The edits](../../scripts/studies/worker-edits.ts) change a word,
padding and token count. Cache hits are exact token ID matches within
this request or its immediate predecessor. The study retains at most
32 Nym windows per revision in memory. Report nearest-rank percentiles
and separate medians per revision because a pooled median depends on
how frequently each type of edit occurs.

```sh
export LESHY_SAMPLE_BASELINE=1
for step in a-gliner a-nym-cache a-nym b-nym b-nym-cache b-gliner; do
  runDesktopStudy "$step-edits" e2e/desktop-choice.ts "$study" "${step#*-}" edits "$dir/$step-edits.json"
done
node scripts/studies/desktop-latency.ts "$dir"/{a-gliner,a-nym-cache,a-nym,b-nym,b-nym-cache,b-gliner}-edits.json
```

## Variable logs · Follow-up frozen before scoring

The edit study repeats a handful of filler words. The incident study
has short examples. Test transfer to 30 distinct log lines with
interleaved synthetic data, where even normalized line templates
differ. The [new panel](../../scripts/studies/variable-logs.ts)
uses 16 new names, 16 controls, three layouts, two insertion positions
and a pair of renderings with and without SGR around each target.
This gives 96 positive instances and 96 controls before styling, or
384 documents. It is an additional same-author check after observing
the color effect. It cannot provide an independent population estimate.

Use the repaired `fc51c0b` desktop build and trial 147 Nym. Count
whole misses, unsafe documents and alarms separately by layout and
style. Verify coverage and output digests with and without caching
for Nym. Check for whole misses across distinct names. Compare the
direction of differences across styles. These are separate inputs
with repeated prefixes, so do not treat them as independent timing
samples or infer typing latency. Freeze both candidates. Do not tune
on this panel.

Fixture digest is
`0a6576bf375010796b4fbed6294c19382b497adfed9ffc551464a6d0dd2bde5a`.
