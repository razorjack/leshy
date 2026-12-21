# Should Nym Small replace GLiNER X-Small on desktop?

## Current recommendation

Keep GLiNER X-Small as the desktop default. In the [December 21
replication](sealed-results.md), Nym Small reduced false alarms on
864 controls from 340 to three. On plain inputs it wholly missed 66
mentions against GLiNER's ten. The [December 20 follow-up](desktop-transfer.md)
also found recurring whole misses. Maintain Nym as an experimental
candidate while investigating the plain-text coverage gap.

The [fixed-score replay](coordinates/README.md) strengthens that
recommendation. After correcting the word lookup, GLiNER had fewer
whole misses on both styled-block panels, including the one where
Nym had narrowly led. Nym still preserved more technical text. Hold
the correction for further testing. It introduced three new block
whole misses per panel and eight more on individually highlighted
values on December 20. The next comparison needs both a regression
check for those exposures and comparable control alarm budgets.

### Before the independent comparison

Keep GLiNER X-Small as the desktop default for now and maintain Nym
Small as an experimental candidate. Nym has a large preservation
advantage and handled the colored incidents much better. GLiNER
protected more complete values in the historical comparison, the
uncolored incidents and the long edits. We do not know how common
these formats are in real use. Pooling the suites would silently pick
that distribution for the user.

The most useful next comparison is between pipelines that can both
read styled logs. A change to the input of the model alone reversed
the order on whole misses. Neither tested change passed the regression
criteria. Nym also needs an independent test and the production
worker's override, cancellation and fallback behavior. The website
demo and the production desktop model are unchanged.

## Results · December 20

### The same incident in six representations

The [frozen Electron comparison](desktop-incidents.csv) ran before the
JSON repair. All 2,304 scans completed. GLiNER produced 37 outputs
whose embedded record failed to parse and Nym produced three. All
three overlapped GLiNER failures. On 2,267 jointly valid outputs,
switching to Nym recovered 656 whole occurrences and introduced 29
whole misses. We excluded 37 documents from that comparison, including
25 positive examples. Treat any inference about missing formats with
care.

We then repaired the shared engine at `fc51c0b` and repeated the
comparison in fresh Electron processes. The following
[post-repair results](desktop-incidents-repaired.csv) include every
document. These are regression measurements on opened data. The
original comparison above remains the transfer test.

| Representation          | Whole misses, GLiNER | Whole misses, Nym | Clean alarms, GLiNER | Clean alarms, Nym |
| ----------------------- | -------------------: | ----------------: | -------------------: | ----------------: |
| Plain                   |                    3 |                11 |                  103 |                10 |
| ANSI around values      |                  412 |               119 |                   44 |                 0 |
| Nested JSON             |                    7 |                 4 |                  120 |                11 |
| Markdown fence          |                    2 |                11 |                  105 |                10 |
| Unified diff            |                    3 |                 4 |                  133 |                13 |
| Colored Node inspection |                  368 |                16 |                   79 |                 5 |
| All six                 |                  795 |               165 |                  584 |                49 |

Each row before the total has 464 marked occurrences across 192
positive documents and 192 clean controls. The 12 scenarios all
favored Nym on whole misses when all six representations had equal
weight. The four uncolored representations together favored GLiNER
by 15 occurrences. Across all six, GLiNER missed at least one whole
value in 191 of 192 positive instances, versus 97 for Nym. Grouped
by distinct marked strings, the counts were 48 of 48 and 27 of 48.
Of 464 source occurrences, 428 for GLiNER and 128 for Nym switched
between whole exposure and at least some coverage across representations.
Partial coverage may still identify someone.

The [scenario sensitivity analysis](desktop-groups.csv) changes that
interpretation. Removing chat from the uncolored examples leaves 15
GLiNER misses and 14 Nym misses, reversing their order. Nym's advantage
on the colored examples survived removing any single scenario. In the
uncolored subset, four distinct strings account for GLiNER's misses
and twelve for Nym's. The scenarios and identities are clustered.

Nym recovered 659 whole occurrences and newly exposed 29. It left
154 partial occurrences versus GLiNER's 57. It cleared 551 clean
alarms but added 16. The number of positive documents retaining any
identifying characters fell from 413 to 236 of 1,152. Of those 236,
58 had been fully covered by GLiNER. A single net score would conceal
all four trade-offs.

### Isolating terminal color

Removing only the style commands from both colored representations
changed the ranking on their 928 marked occurrences. The
[paired diagnostic](desktop-color.csv) used the original Electron
workers. GLiNER went from 780 whole misses to 9, Nym from 135 to 15.
GLiNER changed 123 of 384 clean controls with color and 216 without.
Nym changed 5 and 19. Inspecting the same object with different options
could change wrapping, so we stripped SGR from the emitted output
instead. This is a counterfactual about input, not a recommendation
to drop formatting from a log.

We also held the engine input fixed, including every styling byte,
and varied only what the model and its adapter read. On these 768
documents the [native comparison](desktop-trials.csv) gave the
following results. Native GLiNER differed from Electron by one whole
miss at baseline.

| Native pipeline        | Whole misses | Partial misses | Clean alarms | Newly whole vs raw | Lost marked UTF-16 units vs raw |
| ---------------------- | -----------: | -------------: | -----------: | -----------------: | ------------------------------: |
| GLiNER on raw text     |          781 |             36 |          121 |                    |                                 |
| Nym on raw text        |          135 |            115 |            5 |                    |                                 |
| GLiNER on visible text |            9 |              6 |          206 |                  0 |                               0 |
| Nym on visible text    |           25 |             25 |           19 |                 16 |                             230 |
| GLiNER on both         |            9 |              7 |          229 |                  0 |                               0 |
| Nym on both            |            9 |             24 |           19 |                  0 |                               0 |

GLiNER recovered 772 whole occurrences on visible text but raised
106 new alarms and cleared 21. Reading both views with Nym recovered
126 whole misses without losing marked positions but added 14 alarms.
Both views require additional inference. All variants preserved the
ordered style commands. Neither approach met the predeclared criteria.
On 320 other colored records printed by Node, all four variants
preserved coverage but hurt preservation. Even with zero clean alarms,
both Nym variants replaced 170 additional unmarked units.

As a further regression check, we screened the same proposals on
4,992 styled terminal development cases. The GLiNER union added 191
clean alarms. It introduced no new whole miss but lost six previously
covered units and made one more document unsafe. The Nym union
recovered 93 whole misses but added four alarms. Counting the union
of model predictions is insufficient to guarantee that the final
resolver preserves every previously covered position.

### A whole miss and a surviving name component give different rankings

After the repair, the [variable log follow-up](desktop-variable.csv)
put one marked name or one technical control among 30 distinct log
lines. These are the same 16 new names in three layouts at two
positions, with and without color. There are 96 positives and 96
clean inputs per style. Count the last word by position. Depending
on name order it may be a given name or a surname.

| Model and input | Whole misses | Partial misses | Last word intact | Fully covered | Clean alarms |
| --------------- | -----------: | -------------: | ---------------: | ------------: | -----------: |
| GLiNER, plain   |            1 |              0 |                1 |            95 |           96 |
| Nym, plain      |            4 |              2 |                6 |            90 |            2 |
| GLiNER, color   |            1 |             95 |               96 |             0 |           96 |
| Nym, color      |           52 |             20 |               61 |            24 |            0 |

GLiNER had one whole miss with color. Every other name still exposed
its entire last word. On this subset a whole-miss count favors GLiNER
and a count of fully covered names favors Nym. The 52 Nym whole misses
involved 13 distinct names. In the 192 clean controls GLiNER touched
the literal `runner` in at least one repeated prefix every time. This
is a concentrated failure in the generator's common context. An
alarm in every control does not mean every menu label was replaced.

Switching to Nym introduced 56 new whole misses and recovered two
across both styles. It cleared 190 alarms with none added. This
reverses the whole-miss advantage seen on the first colored incidents.
This follow-up changed the names, layouts, filler and length together,
so it does not identify which change caused the difference. Nym
reused 288 of 2,300 windows with the cache enabled and produced the
same outputs as the uncached pass.

### Checking the model input intervention in Electron

The study worker used the desktop GLiNER inference backend with the
same configuration. Before changing its input we checked that the
complete result digest and scored records for each styled document
matched the corresponding raw pass through the shipping worker.
We applied the same check to Nym. No output from one model was used
to alter the other.

On 768 styled incidents, presenting only visible text to the
semantic pipeline reversed the whole-miss order in Electron too.
GLiNER moved from 780 misses to 9, Nym from 135 to 25. GLiNER added
108 clean alarms and cleared 20. Nym introduced 16 whole misses
and recovered 126. Its visible-only pipeline left 25 whole misses,
versus 15 when styles were removed from the entire engine input.
The resolver still saw the original bytes in the first case.

On the 192 styled variable logs, the raw controls also reproduced
exactly, bringing the total to 960 matched records per model. The same
intervention raised GLiNER's full coverage from zero to 95 of 96 names.
Its whole-miss count stayed at one, but the missed name changed and
five previously covered UTF-16 units were lost. All 96 clean controls
still triggered alarms. Nym improved full coverage from 24 to 60 names
and added two alarms. It recovered 30 whole misses and introduced 12,
leaving 34.

### When a prediction crosses the color reset

Compare the plain logs with the styled logs read through the visible
view. The Nym adapter received identical text in each pair. The engine
still saw different inputs. Whole misses rose from 4 to 34. All 30 new
misses came from dialogue, where the count went from 2 to 32 out of 32.
The debug and metadata layouts had no change in whole misses.

The [boundary probe](../../scripts/studies/desktop-boundaries.ts)
injects one synthetic person prediction with score 0.99 into the same
engine using Nym's policy. All 32 dialogue names were fully covered
in both renderings when the prediction matched the name exactly.
Extending the prediction by one visible space included a color reset
in the projected range. All 32 styled names then remained entirely
visible. The plain names stayed covered but the spaces were consumed.
Including the next character, `»`, gave the same coverage pattern.
A native Nym prediction included that separator in `Malin Bergström »`.

The [semantic filter](../../src/core/detect/semanticNoise.ts) rejects a
prediction containing an opening square bracket as possible syntax.
The reset contains that bracket. In an isolated call to `filterSemantic`
with no structural hits, key values or record syntax, zero of the 32
extended colored predictions survived. Replacing just that bracket
with a space restored all 32 for both extensions. This is a diagnostic
control that deliberately breaks the escape sequence. The filter
runs before [terminal processing](../../src/core/detect/terminal.ts)
can project surviving detections onto the visible text.

This reproduces a failure after inference. It does not show that the
same mechanism explains every real miss. The probe repeats 16 names
at two positions in one layout. Test different separators and styles
on new examples, including styling inside a name, before changing how
the engine handles projected boundaries.

### Why the nested parse check mattered

The model sometimes began a span at the `n` in a newline escape. The
replacement consumed that letter, so a backslash in the inner record
escaped the first letter of the generated name. The surrounding JSON
was still valid. Even parsing _both_ layers missed a case where the
generated name started with `t`. It changed a newline into a tab and
lost the first letter of the fake. Compare the native GLiNER results
for `handoff/6/positive/event` before and after the repair.

The [shared fix](../../src/core/detect/embedded.ts) records control
escapes while decoding validated nested payloads. The [engine](../../src/core/engine.ts)
trims only escapes cut by a final semantic boundary. It leaves a
complete interior escape in a value and respects literal backslashes.
A corrected boundary changes the replacement seed for an affected
span. The [regression tests](../../tests/json-payload.test.ts) compare
the serialized result, including the control itself, at multiple depths.

Native GLiNER repaired 38 invalid outputs plus the parseable case.
Nym repaired three. A separate range comparison including the formerly
invalid outputs restored 39 and 3 unmarked units respectively with no
lost marked position. The other four panels (historical comparison,
Node records, development and validation) had identical before and
after output digests under each model. The Electron rerun cleared
all 37 and 3 nested failures and restored 38 and 3 unmarked units.
An outer JSON check alone would have reported no violations even
before the fix.

### What changed when the pipeline changed?

The [stage comparisons](desktop-stages.csv) keep each model's
predictions fixed within each panel. The old engine is `86b61df`,
whose core matches `1737c93`. The current engine for this experiment
is `f36b103`, before the nested escape repair. Base means shipping
GLiNER settings and the earlier December 17 Nym policy. Tuned means
the experimental trials 146 and 147 respectively. GLiNER trial 146
has never been the shipping configuration in this experiment.

| Panel and policies | Old GLiNER | Old Nym | Current GLiNER | Current Nym |
| ------------------ | ---------: | ------: | -------------: | ----------: |
| Historical, base   |         58 |     103 |             53 |          92 |
| Historical, tuned  |         55 |     103 |             50 |          92 |
| Development, base  |      578\* |     574 |             13 |          40 |
| Development, tuned |          4 |       5 |              4 |           5 |
| Validation, base   |        213 |   154\* |             91 |          71 |
| Validation, tuned  |        155 |     127 |             84 |          55 |
| Incidents, base    |       864† |    184† |           792† |        168† |
| Incidents, tuned   |       821† |    184† |           747† |        165† |

Cells count whole occurrences on valid native outputs. The starred
cells each exclude one invalid document. The incident cells (†)
exclude 38 GLiNER and 3 Nym invalid outputs per pipeline. Their
denominators differ. Read the transition columns for jointly valid
examples and use the fully valid repaired Electron comparison above
for the product decision. The development and validation sets were
part of previous campaigns. They cannot establish generalization.

On the 2,304 historical documents GLiNER won on whole misses in all
four configurations. The near tie on documents with any identifying
text moved from 128 vs 126 (old base) to 116 vs 118 (current base).
Comparing tuned policies on the current engine gave 99 vs 117.
The two-document reversal is too small to treat as a robust advantage.
Nym's policy changes removed 35 whole misses on development but none
on the historical corpus. There, tuning Nym resolved one unsafe
document and changed 417 results. Clean alarms remained at 112, yet
the policy replaced 691 more unmarked UTF-16 units. All that extra
damage came from the nested event layout. In one example a company
replacement swallowed the words `Prepared for` and the preceding
person. A clean-only precision check would have missed it.

The original December 17 historical output digests and per-document
scores reproduced for both baselines. With the new engine, the
desktop-versus-candidate comparison in Electron gave 54 vs 92 whole
misses and 253 vs 112 clean alarms. Nym newly exposed 63 occurrences
and recovered 25. Nym's full output digest matched native inference
on this panel and on the 2,240 Node-generated records. GLiNER changed
63 and 183 results respectively across runtimes. A result digest
includes metadata as well as replaced text. Only three whole-miss
decisions changed on the historical panel, two losses and one recovery
going from Node to Electron.

On the Node records, both Electron workers covered all 6,720 marked
occurrences. GLiNER changed 463 of 1,120 clean controls, Nym 18.
Switching cleared 457 alarms and added 12. This is a strong reason
to continue evaluating Nym even though the historical comparison
still favors GLiNER on whole misses.

### Adapter and policy experiments

The Nym tokenizer represents a literal `▁` and a space with the same
marker. The previous aligner could reject a log containing a terminal
sparkline, or a lone UTF-16 surrogate encoded as a replacement
character. The [real-tokenizer probe](../../scripts/studies/nym-alignment.ts)
went from 45 failures in 5,235 inputs to zero at `0a55af1`, with no
missing positions in the adjacent test name. This is a stress test,
not an estimate of failure frequency. Both Electron workers processed
48 related cases without an integrity failure or a missing value.

All three [quoted-value trials](desktop-trials.csv) failed the clean
controls. On 6,496 development examples the isolated reading reduced
five whole and one partial miss to zero with no new alarms. On the
new probe it removed all 16 whole misses but added six alarms among
288 controls. The in-context reading removed ten and added three.
Requiring both readings to agree produced the same output digests
as the in-context reading on both panels. The second vote provided
no additional protection against false positives here. The 572 inputs
include 284 positives. Duplicate casing variants were removed.

### Interactive edits

Both Electron workers reproduced the original output after every
undo in 96 sequences of six revisions. The 36 whole misses for Nym
were all the same synthetic name, `Tõnu Mägi`, in six positions and
six revisions. GLiNER had no whole miss on this panel. Nym left
identifying characters in 95 revisions and GLiNER in 26. The two
sets did not overlap. This is a repeatable failure on a narrow panel
of 16 accented names, not 36 independent identities.

The cached Nym worker reused 906 of 2,880 windows and reproduced every
uncached output. The cache reused 384 of 480 windows after the padding
change and 40 of 480 after the nine-word prefix. A fixed token window
can shift even when the edited text is far from the name.

The [timing table](desktop-latency.csv) starts with the three shared
exploratory passes, then the six passes in the order specified below.
We used an Apple M1 Pro with 10 logical CPUs and 32 GiB of RAM,
macOS on arm64, Electron 44.12.2, Node 24.18.0 and local WebAssembly
with cross-origin isolation and six inference threads. Each pass had
576 requests, including 480 revisions after the initial log. The
six reruns had 81% to 91% CPU idle before launch, nominal thermal
state and AC power at both samples. Other development activity during
each pass and the energy mode are unknown. Treat times as exploratory,
with a separate quiet replication required for a speed claim.

| Worker            |    Warmup, ms | Median edit, ms |  Edit p95, ms | Peak renderer, MiB |
| ----------------- | ------------: | --------------: | ------------: | -----------------: |
| Shipping GLiNER   | 1,380 / 1,454 |   1,072 / 1,070 | 1,097 / 1,091 |      1,710 / 1,695 |
| Nym with cache    | 1,807 / 1,628 |       347 / 345 |     451 / 446 |      1,639 / 1,632 |
| Nym without cache | 1,669 / 1,611 |       442 / 442 |     449 / 469 |      1,642 / 1,631 |

Each cell gives the first and reverse-order pass, rounded to the
nearest unit. The ordering depends on the edit. On a same-width
word substitution, median GLiNER latency was 314 ms in both passes,
versus 437 and 436 ms for cached Nym. On a padding change the same
workers took about 314 and 105 ms respectively. The p95 gain from
Nym caching was inconsistent across passes. All output digests
reproduced. The study does not measure canceled edits, peak memory
of an isolated model or end-to-end UI responsiveness.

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
(shipping policy), `original` (December 17 Nym), `gliner-tuned` (trial 146) and `nym` (trial 147).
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
for pipeline in gliner original gliner-tuned nym; do
  runDesktopStudy "$pipeline-$suite" "$runner" "$dir/$suite" "$suite" "$pipeline" "$dir/$pipeline-$suite.json"
done
node scripts/studies/desktop-report.ts "$dir/gliner-$suite.json" "$dir/nym-$suite.json"
```

For Electron, build a disposable copy of the desktop shell at the
recorded engine revision. Add a separate study worker to that copy
only. It shares the tokenizer alignment, overlapping windows,
name recovery and policy with the native experiment. It uses local
WebAssembly and a startup check. The study sends sequential revisions
with default settings. It does not implement detector overrides,
cancellation or the production fallback path. The GLiNER runs use the
unmodified shipping worker. A fallback or worker error stops the run.

```sh
app="$dir/desktop"
mkdir -p "$app"
git archive HEAD | tar -xf - -C "$app"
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

### Recreating the stage comparisons

For the December 20 runs use the [study runner](../../scripts/studies/desktop-replay.ts)
at `d752982`. A historical engine snapshot needs only its own core,
configuration, tracks and adapter. Use the same current case definitions
and scorer for both engines. In Bash, after the setup above, the following
prepares two local snapshots. Use a fresh directory. It does not modify
the checkout.

```sh
for revision in 86b61df f36b103; do
  root="$dir/$revision"
  mkdir -p "$root"
  git archive "$revision" src/core scripts package.json leshy.config.ts | tar -xf - -C "$root"
  mkdir -p "$root/scripts/studies"
  cp "$runner" "$root/scripts/studies/"
  ln -s "$PWD/scripts/studies/desktop-choice.ts" "$root/scripts/studies/desktop-choice.ts"
done
for suite in history develop validation incidents; do
  sourceRevision=f36b103
  if [[ "$suite" == develop || "$suite" == validation ]]; then sourceRevision=86b61df; fi
  cache="$dir/fixed-$suite"
  runDesktopStudy "fixed-$suite" "$dir/$sourceRevision/$runner" "$cache" "$suite" collect
  for revision in 86b61df f36b103; do
    for pipeline in gliner original gliner-tuned nym; do
      target="$dir/$revision-$pipeline-$suite.json"
      runDesktopStudy "$revision-$pipeline-$suite" "$dir/$revision/$runner" "$cache" "$suite" "$pipeline" "$target"
    done
  done
  node scripts/studies/desktop-table.ts old-base "$dir"/86b61df-{gliner,original}-"$suite".json current-tuned "$dir"/f36b103-{gliner-tuned,nym}-"$suite".json
done
```

In this session we used the archived `paired-01` predictions for
development and validation after verifying the cache key and
prediction fingerprint. We checked the old result and model-call
hashes for trials 0, 1, 146 and 147 on both splits against the ledger.
For history and incidents we collected predictions with the current
adapter. The alignment repair preceded the incident collection. Those
inputs contain neither literal metaspace nor isolated surrogates.
Check the prediction columns in [the stage table](desktop-stages.csv)
before comparing reruns. Each prediction digest covers the ordered
list of per-document prediction digests. A different digest means
that a new inference run cannot isolate the same resolver comparison.

In the table, `old` and `current` compare GLiNER to Nym on each engine.
`shared` changes the engine while keeping the base policy, and
`policy` moves from base to tuned on the current engine. The
`desktop-candidate` and `electron` rows compare the shipping policy
against trial 147. `runtime` moves from native Node to Electron.
`cache` adds Nym window reuse. `repaired` uses Electron after the
escape repair, and `repaired-native` uses Node. The two sides count
their own valid outputs. Deltas only include jointly valid cases.

Build both the shell and study worker from the same **core**. For the
unrepaired worker, run the build commands from `17e084d` with the shell
at `f36b103`. For the repaired run use `fc51c0b` for both. The input intervention uses the
subsequent study worker built with desktop mode and the same repaired core. The later
runner can drive either disposable build. Run `incidents` and
`plain-inspect` using the earlier build, then repeat `incidents` and
run `variable` on the repaired one. Use the selected study directory
in the following examples.

```sh
node scripts/studies/incident-report.ts "$dir"/worker-{gliner,nym}-incidents.json
for model in gliner nym; do
  node scripts/studies/incident-color.ts "$dir/worker-$model-incidents.json" "$dir/worker-$model-plain-inspect.json"
done
node scripts/studies/nym-alignment.ts
for suite in incidents printed terminal; do
  out="$dir/style-$suite"
  runDesktopStudy "style-$suite" scripts/studies/style-trials.ts "$suite" "$out"
  for model in gliner nym; do
    for variant in visible union; do
      node scripts/studies/desktop-report.ts "$out/$model-raw.json" "$out/$model-$variant.json"
    done
  done
done
```

In the incident reports the first pipeline is GLiNER. `Instances`
counts distinct scenario and party combinations with a whole miss,
`Values` counts distinct exposed strings and `Complete` counts source
occurrences with all six renderings valid. `Flips`, `NewVsPlain` and
`RecoveredVsPlain` use those complete groups only. For the scenario
sensitivity check, sum whole misses for the desired formats, then
drop all rows sharing each scenario in turn. Use
[the comparison runner](../../scripts/studies/desktop-table.ts) with
triples of a label and two paths to regenerate the other paired tables.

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

## Replicating the Electron diagnostics

Use the repaired core, the study worker at `5a2d486` and the corresponding
`worker-gliner` and `worker-nym` raw runs for each complete panel.
The study worker loads the shipping backend in desktop mode for
`gliner-control`. The two `visible` modes apply the same SGR projection
as the native trial. The controls must reproduce each raw record on
the styled subset. These comparisons use the [grouped results](desktop-groups.csv)
and [trial table](desktop-trials.csv). The [variable report](desktop-variable.csv)
adds intact first and last words, counting the last word alone if it
is the only visible text after trimming whitespace.

```sh
for suite in incidents variable; do
  node scripts/studies/desktop-groups.ts "$dir"/worker-{gliner,nym}-"$suite".json
  for model in gliner-control nym gliner-visible nym-visible; do
    file="$dir/$model-styled-$suite.json"
    runDesktopStudy "$model-styled-$suite" e2e/desktop-choice.ts "$study" "$model" "styled-$suite" "$file"
    if [[ "$model" == gliner-control || "$model" == nym ]]; then
      node scripts/studies/check-style-control.ts "$dir/worker-${model%-control}-$suite.json" "$file"
    fi
  done
  node scripts/studies/desktop-table.ts electron-gliner "$dir"/gliner-{control,visible}-styled-"$suite".json electron-nym "$dir"/{nym,nym-visible}-styled-"$suite".json
done
node scripts/studies/variable-report.ts "$dir"/worker-{gliner,nym}-variable.json "$dir"/{gliner,nym}-visible-styled-variable.json
node scripts/studies/desktop-boundaries.ts "$dir/worker-nym-variable.json" "$dir/nym-visible-styled-variable.json"
```

Omit both arguments to the boundary probe to reproduce the fixed
predictions without loading either model or reading worker records.
