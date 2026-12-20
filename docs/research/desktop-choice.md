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
