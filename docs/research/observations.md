# Research notebook

See the [research roadmap](roadmap.md) for the next experiments and open questions.
The [citation guide](literature/README.md) connects these observations to
prior work and identifies what remains untested.

These public working notes collect evidence for a possible engineering article
about local redaction of debugging text. A new observation should identify
the affected pipeline, data, comparison, practical implication and a check
that could invalidate it. If later evidence changes a conclusion, preserve
the earlier result with its scope and explain the revision.

See the [precision comparison](precision.md), [timestamped logs](timestamped-logs.md)
and [services and commands](service-pairs.md) for combined results, split
history, remaining regressions and reproduction commands.

## Paired checks change the interpretation of a smaller error count

December 23, 2026. We rechecked the archived synthetic results from
`445250d` after editorial review. With jq in order A, mapping plain
predictions to colored text reduced parse failures from thirteen to
three. **None of the original failures remained.** The three new
failures were the same records in both orders. Even identical
coverage, parser and command checks did not guarantee the same
effect on the preceding terminal line in grep case `a14`.
[Paired records and conditions](revision/terminal.md#can-software-read-the-message).

On the [field-order pairs](revision/terminal.md#changing-both-orders),
putting the person first in 384 matched pairs recovered only the
first word in 336 names and changed no final-word mask. These are
variants of eight layouts, with both highlights at A. We cannot
separate position from context in this comparison.

Report opportunities for gains as well as losses. Restricting the
Newmean deletions to references with prior coverage excludes all
four gains. And fixing a failed correction can expose more of the
selected text. The final equality check released 82 additional marked
positions in four requests without changing the outside losses.
The [correction study](revision/corrections.md) and [tests](../../tests/research-revision.test.ts)
show how to reproduce these comparisons from the archived tables.

## A correction can preserve ranges and still merge two apparent identities

December 23, 2026. Suppressing a final replacement before generating
fakes agreed with restoring the selected original in a copy of the
finished output on all 1,333 public and 347 collision actions. But
Leshy excludes the values it is **still replacing** from the pool of
possible fakes. A selection can put an original name back in that pool.
Choose the first person's isolated fake as the second person's original.
After Keep, both displayed names coincide. We reproduced the effect
with two research salts and both desktop controls. The construction
is adaptive. It cannot estimate a rate or prove a reader inferred
anything. [Traces and reproduction](revision/corrections.md#what-the-two-panels-missed).

On the same panel, appending a terminal reset after the text repaired
17 of 17 comparable incomplete selections with proposals fixed.
The styled path enforces exact equality again. On the original
inputs, forcing that check restored all 18 incomplete selections but
left every different-spelling loss in the collision study. Test the
selection, the other edits and the generated names separately.
[Matched comparisons and exclusions](revision/corrections.md#the-trailing-reset).

## Aggregate styling tests can hide three different failures

December 23, 2026. In the [worker traces](revision/terminal.md),
changing two technical highlights together hid a reversal visible when
either changed alone. Changing from block to individual highlights
increased whole person misses from one to 53, yet the same 60 of 65
final words were visible. These are paired synthetic examples.

On colored JSON, edits intersected terminal commands in 67 grep
records even though only 65 failed a comparison of command sequences.
A fake starting with `K` can complete the very erase command the edit
cut through. With 32 new salts the same discrepancy occurred for five
salts. None reproduced the original `S` prefix behind twelve scroll
examples. We interpreted only the original allowlisted examples in
tmux. Check the original spans as well as the consuming program, and
record the initial state. [Controls and reproduction](revision/terminal.md#the-first-letter-of-a-fake).

## Another document in the batch can change a redaction

For each of 139 eligible targets from the 240-document public pilot,
the [companion probe](../../scripts/cuda/companion.ts) ran the shipped
GLiNER X-Small graph on two copies of the target. It then replaced
the second copy with another document of equal token and word lengths.
Target feeds, slot, tensor dimensions and weights stayed fixed.

On the Ryzen 9 5950X CPU, changing the peer changed 46 ordered span
lists and eight scrubbed outputs. On the [M1 Pro CPU](cuda/companion-arm64.json),
127 targets had a prediction difference including scores, 45 had a
different span list and four had different outputs. No marked offset
changed coverage on the M1 Pro. On both CPUs, repeating the target
alone, duplicating it or swapping slots in a fixed pair left target
predictions unchanged. The effect also appeared on the RTX 3070 Ti
with TF32 disabled, with 42 changed span lists and six changed outputs.

This dependence on batch contents explains why the [research presets](cuda.md)
keep GLiNER at batch one. Dynamic quantization across examples is a
possible explanation. We have not located the first divergent operator.
The eligible single-window subset and deterministic peer selection
limit generalization. To test the explanation, compare per-example
quantization and the floating-point graph with the same peers.
Reproduce on each CPU using Node 24.18.0, ONNX Runtime 1.27.0 and the
pinned quantized weights.

```sh
LESHY_LOAD=shared LESHY_RUN=peer-replay node --import ./scripts/record-timing.ts scripts/cuda/companion.ts cpu
```

## Matching default outputs can hide threshold differences

The [CUDA pilot](cuda.md#why-these-presets) found matching Nym outputs
with TF32 disabled across 9,376 synthetic inputs at the default cutoff.
For each of the 128 largest eligible score differences per suite,
we placed a cutoff midway between the two scores and replayed the
affected document. At batch 16, six development probes and 62 stress
probes changed the scrubbed output. These deliberately selected probes
can repeat documents. They show that a threshold selected on one
backend can behave differently on the other. They cannot estimate how
often users encounter the effect.

To check a specific counterexample, collect a CPU reference and strict
CUDA Nym predictions on development using the custom commands in the
[runner guide](cuda.md#custom-runs-and-diagnostics). Use batch 16,
length ordering and no token cap for CUDA. Replay
`npm run research:cuda -- verify n-cpu n-strict nym floor=0.5546492854992805`.
On the original machine this changed one output. A different provider
or model build may move the scores across that floor.

## Adding a resolver can move recall in either direction

In the [eleven-model benchmark](../evaluation/v1/README.md), the adapter
and the complete pipeline shared the same model predictions. The
[600-document results](../evaluation/v1/scores.csv) show two different
effects of the same engine. The GLiNER X-Small adapter left some marked
text visible in 209 documents. The full pipeline did so in 71. Nym Base
went from 13 to 19. Its clean alarms fell from 60 to zero across 180 controls.
Compare the `alone` and `pipeline` rows with group `overall` for
`gliner-x-small` and `nym` (Nym Base).

Rules can fill gaps while filtering can discard useful evidence. The totals
alone cannot identify which stage caused each difference. Trace individual
spans through filtering and resolution before transferring a score threshold
between models. This benchmark counts uncovered separators as exposures.
The later studies use a different definition.

## Successful session creation did not establish correct inference

The [runtime decision](../adr/0006-stack-toolchain.md#model-runtime) records
WebGPU sessions that initialized but missed names on Windows 11 with Electron
43 and macOS with Electron 44. Node checks passed. WebAssembly found the names.
The [worker startup check](../../src/worker/glinerBackend.ts) exercises two
synthetic names with the actual session. A test value that a regex or field
rule can recognize would conceal a broken model. Repeat that check in the
shipping renderer when changing runtime providers. These observations apply
to the tested configurations, not all WebGPU implementations.

## Model mistakes depend on the surrounding log

The [second release review](../evaluation/release-audit.md) reported that
GLiNER with the old rules left marked text in 163 of 509 probes in isolation
and 202 when surrounded by log lines. Both totals fell to 20 after tuning on
those probes. The review did not publish the entire exploratory set. Treat
the counts as historical regression evidence. A useful follow-up would pair
the same input with multiple prefixes and suffixes, including a window
boundary, and measure which individual detections changed.

## Similar document leak rates can hide different disclosure risks

The [December 17 independent comparison](../comparison/README.md) measured
GLiNER X-Small and tuned Nym Small on 1,728 positive synthetic documents.
They left identifying text in 128 and 126 documents respectively. Counting
only documents that exposed at least one complete value changed the result
to 58 and 95. Repeated mentions explain why Nym had 103 exposed occurrences
in those 95 documents.

A product team choosing by the first metric alone would miss this difference.
Report whole and fragment-only disclosures separately, alongside clean controls.
The study measured the combined adapter, policy and resolver. It cannot
attribute the difference to weights alone. Reproduce using the
[paired study protocol](../comparison/method.md) at `4c1d97f`.

## A single template can dominate a control rate

In the same study, one SQL family accounted for 96 of Nym's 112 changed clean
controls and 87 of GLiNER's 259. Excluding that family leaves 16 and 172
alarms respectively across 480 controls. The database examples matter,
but varying job numbers does not produce independent failure mechanisms.
Report results by family and repeat comparisons with each family omitted.
The [case data](../comparison/cases.csv.gz) support that analysis.

## December 18, 2026 · Four pipelines on synthetic debugging text

We ran 150 trials in local campaign `paired-01` using the
[protocol](../evaluation/race.md) at `e548b07`. We inspected failures on
6,496 development documents. Only strict improvements reached validation.
The harness evaluated 119 trials on the same 2,505 validation documents
and reported aggregate scores and regression decisions. Those decisions
influenced which changes we kept. We selected 105 changes across the four
tracks and rejected 45. The independent final set remains unused.

Running `npm run race -- verify paired-01` reproduced both models'
predictions across all 9,001 documents. For all four selected pipelines,
the output hashes, model calls, risk fingerprints and scores matched the
recorded results. This checks reproducibility on the same inputs.

| Pipeline                             | Baseline → selected trial | Whole misses on development | Whole misses on validation | Validation documents with identifying text | Clean validation documents changed |
| ------------------------------------ | ------------------------- | --------------------------: | -------------------------: | -----------------------------------------: | ---------------------------------: |
| GLiNER X-Small                       | 0 → 146                   |                     578 → 4 |                  213 → 155 |                                  273 → 206 |                          223 → 223 |
| Nym Small                            | 1 → 147                   |                     574 → 5 |                  154 → 127 |                                  209 → 178 |                            96 → 96 |
| Union (both models on every input)   | 2 → 142                   |                     308 → 1 |                    92 → 87 |                                  110 → 105 |                          372 → 318 |
| GLiNER with conditional Nym fallback | 3 → 152                   |                     576 → 3 |                  213 → 124 |                                  273 → 149 |                          223 → 223 |

The selected pipelines processed 4,077 marked occurrences and 612 clean
controls on validation. A whole miss leaves all identifying letters and
numbers of an occurrence visible. A document can contain several misses.
The [scorer](../../scripts/climb/score.ts) counts partial disclosures in
the document measure and ignores some conjunctions in organization names.

All four selected pipelines passed the integrity checks. Each baseline
had one integrity failure on development, validation or both. The scorer
counts a failed document as a violation and skips its coverage calculation.
For example, the Nym and union baselines each counted 4,075 occurrences
on validation. Report violations alongside the denominators. Otherwise,
a broken output can appear to improve coverage.

The [trial log](paired-01.csv) has one row per evaluated split. Compare a
row with its parent on that split. The `newRisks` column counts previously
absent fingerprints of whole misses, errors or integrity failures.
`estimatedInferenceMs` sums cached inference times for the requested model
calls. The source identifier hashes the JSON-encoded track file.
The output hash covers both the scrub results and model calls. The
`reason` column records the decision at the time of the trial. The local
snapshots are outside version control, so the log supports checking the
arithmetic but cannot reconstruct every candidate.

### Development gains transferred unevenly

Tuning the union eliminated 307 of its 308 whole misses on development
but reduced the validation total by only five. GLiNER alone
reduced its validation total by 58. The union still had the fewest whole
misses, at a cost of changing 318 clean controls compared with Nym's 96.
The development and validation templates differ, and variants within a
family share many features. A fresh comparison should vary templates and
vocabulary independently to separate those effects.

### The resolver can discard evidence from both models

The [frame filter](../../src/core/detect/codeNoise.ts) recognizes a line
shaped like a function call as stack syntax. A synthetic exception with
quoted arguments matched this pattern. In some cases, both models located
identities correctly but the [syntax filter](../../src/core/detect/semanticNoise.ts)
removed their predictions. Each of the four baselines left the same 276
whole occurrences exposed in the traceback family, including 144 names.
For 262 of the 276 misses, at least one model predicted the exact source
boundaries before resolution. Both did so for 151, and both also got the
type right for 100. To check this, take the baseline union's development
issues of kind `whole`, restrict to format `traceback` and compare each
marked interval with the two sets of decoded spans for that input.

Trials 8–11, 16–23 and 26–29 recovered those 276 occurrences per pipeline
with contextual argument parsing. Validation whole counts did not change.
The effect comes from one family of 144 documents. This is a reason to
inspect predictions both before and after resolution, and to test new
exception formats. It does not show generalization to arbitrary calls.

A failed parser is informative here. Trials 12–15 allowed apostrophes
inside a single-quoted literal without distinguishing a closing quote.
They reduced the number of unsafe documents by 22 but increased the count
of completely exposed occurrences by 71 on development. The scorer rejected
them. Test adjacent single-quoted arguments and surnames with apostrophes
together.

For example, compare `OrderFailed(42, 'Emily Ward', 'Kühn-Beck')` with
`format('Read-Only', 'Account Settings')`. A blanket exception for quoted
strings would also change ordinary program labels.

### Preserving escaped delimiters is part of detection quality

Trial 4 fixed a JSON syntax failure without changing the model. In a JSON
string, a prediction started at the letter following a backslash in a newline
escape. Replacing from that position left the backslash attached to synthetic
text. Constraining the span boundary to leave the escape intact removed the
failure. Test with actual escaped input and parse the output. Checking only
whether sensitive characters disappeared would miss this failure.

### A rule transfer can look inert on one corpus and useful on another

Adding the portable Nym context rules to GLiNER produced byte-identical
output digests in the December 17 study. On December 18, trial 24 transferred
those rules to GLiNER with the preceding argument and escape fixes in place.
It recovered 127 whole occurrences on development and 38 on validation with
no increase in clean alarms. Trial 25 replicated the change on the fallback
pipeline. Both use the same documents. This comparison varies both corpus
and prior changes. A controlled follow-up would cross the rule toggle and
prior changes on a fresh mix of records, speaker turns and prose.

### Improvements in totals can conceal a new disclosure

Trials 52–54 used GLiNER first and ran Nym only if no GLiNER span reached
a confidence threshold. Raising the threshold from 0.55 to 0.90 increased
Nym calls from 877 to 4,816 of 6,496 development documents. Whole misses
fell from 105 to 35. This compares two settings against the same parent.

Trial 57 requested the second model on all 6,496 development documents. Relative
to trial 54 it reduced whole misses by seven on development and 44 on
validation. The validation comparison still found one new risk fingerprint.
That vetoed the change. The fingerprint alone cannot identify the cause.
A release decision based only on the two totals would overlook this
regression. Preserve case-level comparisons, including the occurrence
index for repeated values, even when reporting aggregate results.

### A high score for one entity says little about another

Trial 54 skipped Nym when any GLiNER span scored at least 0.90. Trial 58
also ran Nym if GLiNER returned no person and used only Nym person spans
in that additional pass. That cost 107 extra calls on development and 27
on validation. It recovered one additional whole occurrence on each split.
A per-entity routing policy is worth testing against a latency budget,
though these small differences do not establish its value on real traffic.

### A drop in false alarms may be local to a template family

Trials 42–45 distinguished technical component labels from names. Development
clean alarms dropped by 305 for GLiNER and 144 for Nym, while neither saw a
change in validation alarm counts. An ambiguous display field also showed
why changing only model confidence may fail. In a synthetic widget record,
the field detector claimed the component label as a person independently
of model confidence. Test the same label in a display field, an explicit
personal field and a company field. The latter two should remain protected.

### A substitution can preserve syntax but change the number of arguments

Trial 81 reduced Nym's development whole misses by 35 and validation
whole misses by one. Development excess grew by 112 UTF-16 units. In
28 exception messages, the matcher consumed the separator between a
person and the adjacent company. A call shaped like
`save(42, 'Ana Mota', 'Hill LLC')` became a call with just two arguments.
Both identities disappeared, and the result still looked like legal code.
We rejected the trial. A useful fidelity check for structured formats is
to compare the shape of the parsed input and output, including row widths,
argument counts and field names, independently of the values.

### Repeated synthetic names can make unrelated formats look broken

At trial 85 the union still exposed nine whole values in development,
across six formats. Normalizing the exposed strings to NFC, lowercasing and
collapsing whitespace produced just three distinct names. Each appeared
three times. Before tuning, the union exposed 308 whole occurrences covering
256 distinct normalized values across 15 formats.

Summarize failures along both dimensions. Counting formats alone could lead
an engineer to build six parsers for a shared recognition problem. The
normalized values are a diagnostic grouping, not a way to count people.
Names can coincide. Never add specific fixture names to a detector.

### A broad threshold increase removed excess and exposed identities

Relative to trial 85, raising the GLiNER input cutoff to 0.50 in the union
reduced excess by 3,834 UTF-16 units and clean alarms by 29. Trial 87 also
left six more whole occurrences visible. The 0.40 and 0.65 variants failed
the development check too. All three stopped before validation. A lower
total of unnecessary edits is insufficient evidence of better redaction.

### The same address cutoff behaved differently in three pipelines

Trial 89 raised only the minimum score for GLiNER address predictions to
0.35 in the union. It removed seven clean alarms on development and 54 on
validation, with unchanged counts of identifying characters. At 0.50,
trial 90 exposed seven more identifying characters on development.

In GLiNER alone, 0.35 exposed ten more identifying characters in one
additional development document (trial 149). In the fallback pipeline,
0.35 reduced excess by 255 UTF-16 units on development and 116 on
validation with no change in clean alarms or identifying characters
(trial 152). It also saved 74 and 50 Nym calls respectively. A low-scoring
address can itself trigger the second model. Filtering it before routing
can change the evidence available for other entities. Raising the cutoff
again to 0.40 passed development and exposed six more identifying characters
on validation (trial 153).

The tracks also differ in their policies and prior changes. To isolate
the interaction, hold the resolver fixed and compare applying the cutoff
before routing with applying it after the second model runs.

### A prediction may be too weak to justify skipping the other model

Trial 115 counted text covered by GLiNER predictions when deciding whether
any words still needed a second pass. It saved 728 Nym calls but left two
additional whole occurrences exposed on development. In both cases the
first model had an organization prediction below the threshold for an
isolated match. The [resolver](../../src/core/detect/semanticNoise.ts)
discarded it. A routing policy that relies on model spans should check
whether the resolver will keep them.

Trial 127 required stronger evidence before skipping the second pass. It
saved 74 calls and tied its parent's development quality counts. The
protocol rejected the tie without validation. Equal counts cannot establish
that the same documents passed. To test speed improvements in a future
session, consider admitting exact output ties to validation when they use
fewer model calls. Compare the scrubbed output separately from the call
sequence, since the current [replay hash](../../scripts/race/evaluate.ts)
includes both.

### Combining predictions can change text that both single pipelines preserve

On development, GLiNER and Nym both missed 320 of the same whole
occurrences at baseline. The union still missed 308 of those. It also changed 197 clean
documents that both single pipelines preserved.
Of these, 131 came from one SQL family. After tuning the three pipelines
separately, 17 clean documents still showed this effect.

For example, in a synthetic SQL update GLiNER gave `BLOCKED` an organization
score of 0.43 and Nym returned no spans. GLiNER's [default
configuration](../../src/core/config.ts) requires 0.50 for an organization
that stands alone. The baseline union passed GLiNER's prediction through
[Nym's policy](../../scripts/climb/target.ts), which omits that requirement.
It replaced the status. The same mechanism helped in a transcript where a
name scored 0.49 as an organization. Nym returned no spans there either.
The union replaced both instances of the name.

To reproduce the baseline comparison, prepare a campaign at `e548b07` and
join development issues for trials 0, 1 and 2. Exclude any document with
an integrity failure in any pipeline. Intersect `whole` issues by document
and occurrence index. Exclude regression probes, then count documents
with no gold spans and `excess` in trial 2 alone. Inspect
`extra/120000/en/0/cleanSql` and `extra/120000/en/44/transcript`. A follow-up
comparison should apply the same resolver to both single models and the union
to separate the effect of combining predictions from the effect of changing
the acceptance policy.

### Conditional fallback still ran both models on most documents

The selected fallback requested Nym for 5,159 of 6,496 development inputs
and 2,037 of 2,505 validation inputs. Skipping about one in five secondary
calls left the median development scan closer to running both models than
to Nym alone.

| Pipeline           | Median, pass 1 / 2 (ms) | 95th percentile, pass 1 / 2 (ms) |
| ------------------ | ----------------------: | -------------------------------: |
| GLiNER baseline    |            8.82 / 10.56 |                    14.18 / 18.77 |
| GLiNER trial 146   |            8.72 / 10.35 |                    13.58 / 16.64 |
| Nym baseline       |           13.70 / 16.48 |                    28.82 / 35.08 |
| Nym trial 147      |           13.74 / 17.37 |                    28.85 / 37.41 |
| Union trial 142    |           27.75 / 28.70 |                    45.76 / 56.82 |
| Fallback trial 152 |           24.79 / 24.88 |                    43.35 / 43.52 |

We ran the rows in order and then in reverse, starting a new Node 24.18.0
process for each row on an Apple M1 Pro. We loaded both models and warmed
up on the first five development inputs. Each timed scan ran the full
`scrub` call with live, sequential inference and the selected policy. For
fallback we repeated selection with both predictions when the first call
requested Nym. We hashed results and model calls outside the timed interval
and checked against the trial log. Each pass contains 6,496 scans in corpus
order. Percentiles use the nearest rank.

The second pass slowed down for both single-model baselines. These
measurements do not isolate the cost of the new rules. They also exclude
model startup, the renderer and interactive caching. Recheck with the
packaged application before choosing a desktop model.

These timings are provisional. We did not record continuous machine load
or the exact overlap with other jobs. The [timing protocol](timing.md)
describes how to repeat this comparison.

We repeated the union after seeing a cluster of slow inputs. Its 99th
percentile went from 55.58 ms to 236.34 ms to 381.79 ms across three
passes. The third median was 36.30 ms. Of the 151 inputs taking more than
100 ms on pass two, 101 crossed that threshold only on that pass. All 101
were in the same 500-document block. The machine was under heavy load
during the last pass. Repeated slow cases and transient delays both affect
these measurements. Repeat on an idle host with shuffled document order
before attributing a tail latency difference to a model.

### A one-character edit can invalidate every cached window

We compared two 256-line synthetic logs of 16,697 UTF-16 units each. In
one, the worker tags were four digits. In the other, the tags were four
letters. Both sets of tags were unique. GLiNER's [line
compaction](../../src/core/detect/semantic/repeatedLines.ts) treats runs
of digits as interchangeable when matching long lines. The first log
shrank to 317 units for inference. The second stayed at its original length.

| GLiNER trial 146, model calls | Initial scan | Replace a late digit | Then prepend `!` |
| ----------------------------- | -----------: | -------------------: | ---------------: |
| Numeric worker tags           |            1 |                    0 |                1 |
| Alphabetic worker tags        |           20 |                    1 |               20 |

The [window cache](../../src/core/detect/semantic/detect.ts) uses window
text as part of the key. A same-width digit edit near the end left 19 of
20 windows reusable. A one-character insertion at the start shifted the
word boundaries for every window. Each cached result matched a fresh
scan of the same revision in all three repetitions.

For the alphabetic tags, the GLiNER pipeline made 242 replacements before
the prefix edit and 232 afterward. With numeric tags it made three in both
cases. Nym trial 147 made three on both logs before and after the digit
edit. We did not run Nym on the prefix edit. Only three names were intended
for replacement. Counts alone do not measure boundary accuracy. Different
tag contents change both model predictions and compaction, so this test
cannot isolate which caused the extra replacements.

To repeat, join the following lines with LF, without a trailing newline.
Use zero-based indices 0 through 255. Set `tag` to `1000 + i` or to `aa`
followed by two base-26 letters with `a` representing zero. Append
` contact=` and one of `Cleo Huerta`, `Đức Phan` and `Agata Górska` on lines
0, 129 and 255 respectively.

```text
INFO worker={tag} queue=mail step=dispatch elapsed={100 + i}ms state=OK
```

Change `343ms` to `344ms` on line 243, then prepend `!` to the edited
document. Keep one `WindowCache` across revisions and count calls to
`extractEntities`. For each edit, also run with an empty cache and compare
the complete scrub results. Include both kinds of edits and both kinds
of repetition in interactive benchmarks.

## A leading space changed redaction with identical model predictions

One space before a call changed which arguments Leshy redacted. At
`3745c1e`, a Go stack frame rule treated a whole line such as
`dispatch.notify("Ada Reed", "Walnut Ltd")` as program syntax when the
call began in column one. Indentation prevented the match.

The [paired probe](../../scripts/studies/indentation.ts) generated 1,536
calls with a name and a company, using three call shapes and seeded English,
German and Polish Faker data. Each call ran with and without a leading space.
After shifting offsets by one, the predicted spans, labels and scores matched
in every pair for both models. Replaying those shifted predictions on the
indented text reproduced the live results. This isolates an effect downstream
of model inference.

| Pipeline       | Whole occurrences visible in column one | With one space | After the fix, either layout |
| -------------- | --------------------------------------: | -------------: | ---------------------------: |
| GLiNER X-Small |                                   2,974 |            214 |                          214 |
| Newmean Small  |                                   2,974 |            706 |                          704 |

Of 3,072 marked occurrences, the space alone moved 2,760 and 2,268 respectively
out of the wholly visible category. Some still leaked fragments. At `c2dd32b`,
Leshy recognizes machine arguments separately from quoted values. No whole
occurrence changed exposure when indented. The [counts and hashes](indentation.csv)
also show the trade-off. In a separate set of 32 calls with technical strings,
both pipelines changed zero unindented controls before the fix, 19 indented
controls before it and 19 in either layout afterward. A parser can achieve low
false alarm counts simply by ignoring every value in a context. Pair clean
and sensitive examples in the same syntax, then test changes to whitespace.

This diagnostic deliberately exercises one failure mode. Its templates and
32 controls cannot estimate the prevalence or cost of that failure in actual
logs. The scores use the [hill-climb definitions](../../scripts/climb/score.ts).
Both adapters use native CPU ONNX with the app's settings. The demo adapter
uses one thread. Browser and desktop runtime behavior can differ.

To reproduce, use the repository's Node version, install dependencies and
obtain the pinned model files as in [edition 1](../evaluation/v1/README.md).
From the repository root, copy the probe into an isolated copy of each revision.
The commands leave the working tree and the protected evaluation set alone.

```sh
for rev in 3745c1e c2dd32b; do
  dir=".benchmark/indent-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core scripts tests/fixtures leshy.config.ts | tar -xf - -C "$dir"
  mkdir -p "$dir/scripts/studies"
  cp scripts/studies/{shipping,indentation}.ts "$dir/scripts/studies/"
  for model in desktop demo; do
    LESHY_RUN="indent-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/indentation.ts" "$model"
  done
done
```

## Log compaction changed which metrics favored the same pipeline

A repeated-line optimization can change detection even when every copy is
mapped to the right source offsets. We compared three ways to read six-row
logs. The full pass saw all rows in context. Leshy's default compact pass
read the first row and copied its predictions to the other five. The combined
pass used the union of predictions from the first and last representatives,
taking the higher confidence for an identical span and label.

Each [pair](../../scripts/studies/repeated-rows.ts) swapped the first and last
rows, which had one-digit and six-digit batch IDs. The four middle rows stayed
byte-identical. We used 13,824 sensitive pairs and 512 clean pairs per model.
The table pools both orders, giving 165,888 marked occurrences, 27,648 sensitive
documents and 1,024 clean documents per row. “Changed pairs” counts pairs where
at least one middle occurrence switched between wholly visible and at least
partly covered. “Unsafe” includes any surviving identifying fragment.

| Pipeline       | Model input | Wholly visible | Unsafe | Clean alarms | Changed pairs |
| -------------- | ----------- | -------------: | -----: | -----------: | ------------: |
| GLiNER X-Small | Full        |             90 |    221 |        1,024 |             7 |
| GLiNER X-Small | Compact     |             54 |    349 |          959 |             3 |
| GLiNER X-Small | Combined    |             36 |    307 |          988 |             0 |
| Newmean Small  | Full        |         45,097 |  9,262 |            0 |           401 |
| Newmean Small  | Compact     |         20,934 |  6,154 |          250 |           727 |
| Newmean Small  | Combined    |         16,572 |  5,306 |          372 |             0 |

GLiNER left fewer occurrences wholly visible under compaction, yet more
documents retained fragments. Counting paired outcomes explains the net
change. Relative to the full pass, 234 documents became unsafe and 106 became
safe. Newmean moved in the opposite direction on that measure, with 73 newly
unsafe and 3,181 newly safe. Aggregate gains can hide regressions on particular
documents even with the same model and resolver.

Using both representatives removed this particular order effect. Both orders
contribute the same evidence by construction. It also raised clean alarms
relative to using just the first row. The [per-category counts](repetition.csv)
separate names, companies, addresses and controls. For Newmean, companies
accounted for 572 of the 727 pairs affected by order under compaction. These
are correlated examples with one repeated identity per log and a small set
of prompts. The controls repeat 64 technical messages with different IDs.
Neither the alarm rates nor the ranking should be extrapolated to arbitrary
logs. Swapping the ends changes both the value and the width of the leading
ID. We did not isolate those effects or measure the cost of a second pass.

The [probe](../../scripts/studies/repetition.ts) bypasses compaction in the
full pass by replacing newlines with spaces for inference alone. It checks
equality of GLiNER word sequences and offsets or Newmean token IDs and units
on every log before doing so. The resolver always sees the original log.
The adapters use native CPU ONNX and the same settings as the indentation
study. Each result hash covers the synthetic pairs, predictions and output
digests in generation order.

### A copied numeric subtoken can become an empty span

The first Newmean run stopped when the scoring harness rejected an empty
span. A separate [width probe](../../scripts/studies/number-spans.ts) found
17 empty spans in seven of the 14,336 long-ID-first logs at `89248b4`.
A model can label just the last digits of a six-digit number. Clamping both
ends to the length of a shorter number then maps them to the same point.
At `5899596`, a boundary inside a digit run with a different width expands
outward to the edge of the target number. The same probe found zero empty
spans. This trades exact digit boundaries for coverage when correspondence
is ambiguous. The abandoned run contributed no scores to the table.

To reproduce, use the model setup above. Run the GLiNER study at `89248b4`
and the completed Newmean study at `5899596`. Compare methods within each
revision. The width fix is the only engine change between them.

```sh
for rev in 89248b4 5899596; do
  dir=".benchmark/repetition-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core scripts tests/fixtures leshy.config.ts | tar -xf - -C "$dir"
  cp scripts/studies/{repeated-rows,repetition,number-spans}.ts "$dir/scripts/studies/"
  LESHY_RUN="width-$rev" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/number-spans.ts"
  model=desktop
  if [ "$rev" = 5899596 ]; then model=demo; fi
  LESHY_RUN="rep-$rev" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/repetition.ts" "$model"
done
```

## The benchmark and detector share a source of given names

The app's [given-name lookup](../../src/core/generate/givenNames.ts) includes
the Faker data that supplies many of our test names. A new random seed can
change every example while leaving that vocabulary overlap intact.

At `4fc4a77`, we selected 192 distinct listed given names from the English,
Polish and German generators. For each, the [probe](../../scripts/studies/spellings.ts)
replaced one internal letter with a lowercase ASCII letter so the new spelling
fell outside the lookup. We held the surname, length, case style, template and
marked offsets constant. Sixteen layouts and three case styles produced 9,216
pairs per pipeline. Each number counts fully visible names.

| Pipeline       | Listed | Altered, live inference | Altered, original predictions |
| -------------- | -----: | ----------------------: | ----------------------------: |
| GLiNER X-Small |    177 |                     501 |                           346 |
| Newmean Small  |  1,072 |                   1,850 |                         1,559 |
| Rules only     |  4,632 |                   5,568 |                         5,568 |

In the desktop pipeline, 359 pairs lost all coverage and 35 gained some
coverage after the edit. Reusing the listed spelling's offsets, labels and
confidence on the altered spelling still produced 169 losses. Of those, 91
were in reviewer fields, 76 in chat and two in table rows. The model alone
cannot account for that gap. The replay still changes the letters seen by
all downstream rules, so it cannot isolate the effect of one lookup. Casing
mattered too. Of the 501 whole desktop misses on altered spellings, 465
were in lowercase.

These are deliberately perturbed spellings. They do not represent the
distribution of real names outside the list. We kept each surname unchanged
and repeated each pair across formats. Report results by layout and spelling
family alongside random-seed tests. Keep a separate sample with independently
authored names and clean labels before extending direct role matching.

The [aggregate file](spellings.csv) includes per-layout results, transitions
and counts of documents with identifying fragments. Case rows 0, 1 and 2
mean original case, lowercase and uppercase. Reproduce with the pinned files
and native ONNX setup above. Each hash covers both generated cases, both
sets of predictions and all three score records in pair order.

```sh
rev=4fc4a77
dir=".benchmark/spell-$rev"
mkdir -p "$dir"
git archive "$rev" src/core scripts tests/fixtures leshy.config.ts | tar -xf - -C "$dir"
cp scripts/studies/{spellings,spelling-score}.ts "$dir/scripts/studies/"
for model in desktop demo rules; do
  LESHY_RUN="spell-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/spelling-score.ts" "$model"
done
```

### Repeating the spelling experiment after the field and chat fixes

At `4ec805f` the same 9,216 pairs produced **zero** whole-coverage
transitions in either direction with fixed predictions in all three
pipelines. Previously there had been 169 losses on desktop, 491 in the
demo and 940 with rules alone. The extra context in reviewer fields,
author columns and adjacent support replies let the engine cover names
without relying on a given-name match.

With fresh predictions the desktop pipeline still lost coverage on 109
pairs and gained it on 35. Whole misses went from 173 for listed names
to 247 for altered names. The demo lost coverage on 262 pairs and gained
it on 66, with 1,056 and 1,252 whole misses respectively. Equal totals
would not by themselves establish stability. The paired transitions tell
us whether the affected examples are the same.

This is a rerun of the diagnostic used to choose the fixes. It does not
establish invariance to other edits, names or contexts. Repeat the command
above with `rev=4ec805f`. The [shipping results](shipping.md) include
separate technical-label controls that caught a false-alarm regression.

## A technical label can change more often in a mixed document

Changing one nearby string from an interface label to a person's name
increased desktop replacements of the **unchanged setting** in all 16
layouts at `186a27f`. The demo changed the setting less often in 13
layouts and more often in three. A test set of entirely clean documents
cannot measure this effect.

We crossed two substitutions in [6,144 documents](../../scripts/studies/neighbors.ts).
One slot held a person or a UI label, the other a company or a setting.
We varied the first slot's case and used 32 groups of four literals.
The slots shared a layout, including calls, arrays, nested objects,
transitions, adjacent fields and separate statements. In one quartet,
`store.put("Auto Save", "Scroll Speed", false)` became
`store.put("Auto Save", "Pia Guo", false)`. The setting stayed fixed.

Each row below follows the setting in 1,536 matched pairs. A hit means
a model span or a final replacement touched **any** of its characters,
regardless of type. We count the two directions separately.

| Pipeline and stage   | Beside UI label | Beside person | Newly touched | No longer touched |
| -------------------- | --------------: | ------------: | ------------: | ----------------: |
| Desktop predictions  |           1,165 |         1,335 |           197 |                27 |
| Desktop replacements |             847 |         1,100 |           291 |                38 |
| Demo predictions     |             332 |           329 |            69 |                72 |
| Demo replacements    |             328 |           283 |            55 |               100 |

The net difference on desktop rose from 170 before resolution to 253
afterwards. In the demo it changed from −3 to −45. These are counts at
two stages, not an attribution to any one rule. The [full results](neighbors.csv)
include the reverse substitution. Replacing a setting with a company
increased replacements of the neighboring UI label from 631 to 847
on desktop and from 659 to 687 in the demo. Rules alone showed no
transitions. On this sample they also missed most sensitive occurrences.

The sample deliberately combines names with ambiguous title-case phrases.
The same literals recur across layouts, and some names have identical case
variants. The slots differ in vocabulary and formatting. Neither the rates
nor the contrast between slots estimates behavior on user data. The
prediction stage includes adapter decoding and thresholds. It does not
measure raw logits. For a transfer test, rotate unseen labels through both
slots and sample independent names for each layout.

For reproduction, use the [shipping setup](shipping.md) with the archived
engine and run the paired scorer. The output includes digests of the
annotated cases and the per-document prediction and output digests.

```sh
rev=186a27f
dir=".benchmark/neighbors-$rev"
mkdir -p "$dir"
git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
git archive HEAD scripts tests/fixtures | tar -xf - -C "$dir"
for model in desktop demo rules; do
  LESHY_RUN="neighbors-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/neighbor-score.ts" "$model"
done
```

### Replaying neighboring labels after the engine changes

At `3f3e7aa` both pipelines changed fewer settings in this development
set than at `186a27f`. The direction of the neighbor effect persisted.
Desktop changed 572 settings beside a UI label and 707 beside a name,
a net increase of 135. The increase appeared in all 16 layouts. The demo
changed 149 and 99, a net decrease of 50. Fourteen layouts showed a
decrease and two tied. Each comparison uses 1,536 pairs.

This result does not predict the direction of change for technical
phrases in general. On the [separate transfer set](transfer.md) the two
pipelines changed more controls in mixed documents than the starting
engine. The settings here were part of development, and the sets use
different vocabulary, layouts and starting revisions. To reproduce
the updated [rows](neighbors.csv), use `rev=3f3e7aa` above.

## A prefix edit can expose one name while hiding another

At `4764296` we changed the first word of each of 3,840 synthetic logs
from `INFO` to `iNFO` or `+INFO`. Each edit had the same original for
comparison. There were 3,072 logs with one marked value and 768 clean
logs. Each of 48 sets of values appeared at 16 positions. We disabled
no production behavior and checked that none of the inputs were compacted.

| Desktop, GLiNER X-Small                  | Original | Change case | Insert plus |
| ---------------------------------------- | -------: | ----------: | ----------: |
| Marked values wholly visible             |       43 |          42 |          41 |
| Newly wholly visible                     |          |           6 |          11 |
| No longer wholly visible                 |          |           7 |          13 |
| Logs with identifying characters visible |      117 |         114 |         114 |
| Newly unsafe logs                        |          |          14 |          24 |
| Newly safe logs                          |          |          17 |          27 |
| Clean logs changed                       |      728 |         753 |         731 |

Both edits reduced the unsafe count by three. Looking only at that
difference would miss 38 transitions from fully covered to exposed
across the two comparisons. Lowercase names accounted for 14 of 14 and
21 of 24 respectively. None of the same names in their original case
had identifying characters visible in any of the three runs. A transition
to wholly visible can start with partial exposure, so the two kinds
of loss should not be added.

The test used one window cache per triple, in the order original,
case change, insertion. The case change reused 3,840 windows in total.
The insertion shifted the word positions and reused none. **All 7,680
edited results matched independent uncached runs**, including semantic
spans, scores and final replacements. Cache reuse does not explain the
changes we saw. Shifting window boundaries is also unnecessary for some
changes to occur. We did not isolate tokenization from contextual scoring.

The [position breakdown](window-edits.csv) uses the original zero-based
word index. Each position has 192 marked and 48 clean logs. Inserting a
word moves the target from 209 to 210 into the overlap, or from 249 to
250 out of the first window. Losses also occurred away from those
boundaries. Positions share text, names and templates. The small number
of losses cannot establish which positions are riskiest. The controls
use ambiguous labels such as `Remote Scheduler` after phrases also used
for people. The clean count includes changes anywhere in the log.

Reproduce with the [shipping setup](shipping.md). The last column
contains the run digest over all triples, repeated for each group.

```sh
dir=.benchmark/window-4764296
mkdir -p "$dir"
git archive 4764296 src/core leshy.config.ts | tar -xf - -C "$dir"
git archive d423ad5 scripts tests/fixtures | tar -xf - -C "$dir"
LESHY_RUN=window-score-16 LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/window-score.ts" 16
```

### Replaying the same edits after the log changes

Using engine `7d5981d` with the same runner, none of the 3,072 marked
logs retained identifying characters and none of the 768 clean logs
changed, in any of the three variants. All 7,680 cache comparisons
again matched. See both revisions in [the results](window-edits.csv).
To reproduce, substitute `7d5981d` for `4764296` in the previous commands.

This is a development check. We used the original logs at four positions
(50, 209, 249 and 300) to work on telemetry, processing roles, names and
billing entities. The rest share the same targets, prompts and filler.
In particular, every generated first name in this sample passed a
name-list check. The [actor spelling experiment](#a-field-rule-can-improve-both-spellings-while-widening-the-gap-between-them)
shows why this set is insufficient to evaluate unfamiliar names.

## Outer syntax and span coverage can both miss a broken encoded value

We wrote the same synthetic field in eleven representations, including
a form body inside JSON and a JSON string containing another JSON
document with Unicode escapes. The [probe](../../scripts/studies/encodings.ts)
checks the exact bytes around the field, decodes the replacement through
the expected layers and compares it with the replacement in ordinary
JSON under the same salt. We also ran the usual integrity checks.

| Engine and backend | Unchanged sensitive values | Damaged records | Exact spans | Different pseudonyms / comparable pairs | Changed controls |
| ------------------ | -------------------------: | --------------: | ----------: | --------------------------------------: | ---------------: |
| `b4c00ea` desktop  |                         57 |              43 |       3,011 |                             287 / 2,723 |              177 |
| `b4c00ea` demo     |                        113 |               0 |       3,010 |                             286 / 2,722 |               91 |
| `b4c00ea` rules    |                        144 |               0 |       2,985 |                             261 / 2,697 |                0 |
| `ffb507e` desktop  |                          0 |               0 |       3,168 |                               0 / 2,880 |               74 |
| `ffb507e` demo     |                          0 |               0 |       3,168 |                               0 / 2,880 |               39 |
| `ffb507e` rules    |                          0 |               0 |       3,168 |                               0 / 2,880 |                0 |

All six runs had zero standard integrity violations. In the first desktop
run, 43 of 3,960 records failed the additional checks. A partial match
starting inside `%22Northgate` can consume the digits of the encoded
quote and strand a percent sign. Replacing part of an escaped Unicode
sequence can leave the outer JSON parseable while the inner string no
longer decodes. A separate failure affected even exact matches. Form
spaces written as `+` could enter the derivation key literally. All 261
pseudonym disagreements in the first rules run occurred in the two form
layouts. In those layouts the rules also left all 144 reviewer values
unchanged.

The changes in `4cd03ad` and `ffb507e` interpret form spaces within
parameter boundaries and respect encoded character boundaries. Existing
form pseudonyms can change as a result. A literal plus in form data
should be written as `%2B`. The [full results](encodings.csv) separate
formats and field types. An exact span is a single replacement with the
expected type and offsets. A comparable pair also requires both values
to decode and the JSON reference to have an exact span. Damage counts
include all records, including the 792 controls. The columns overlap.

A fresh rerun at `3f3e7aa` reproduced the aggregate counts above for
`ffb507e` across all three backends.

These are development regressions using 24 names in three case styles,
two person keys, 12 repeated companies, tagged email addresses and 24
technical labels. We used the failures to design the fixes. The results
do not establish general support for arbitrary nesting or mixed encodings.
The decoder checks the expected representations here and is not a
general-purpose validator. Reproduce with the [shipping setup](shipping.md).

```sh
for rev in b4c00ea ffb507e 3f3e7aa; do
  dir=".benchmark/encoding-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive a7a9af7 scripts tests/fixtures | tar -xf - -C "$dir"
  for model in desktop demo rules; do
    LESHY_RUN="encoding-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/encoding-score.ts" "$model"
  done
done
```

## A field rule can improve both spellings while widening the gap between them

A detector that knows every generated first name can appear to solve a
layout. To test that risk, we reused the [one-letter perturbation](#the-benchmark-and-detector-share-a-source-of-given-names)
in six audit messages. We held the surname, case, layout and offsets
fixed within each pair. The 192 names, three case styles and six layouts
yielded 3,456 pairs. We also substituted 32 technical roles in the same
styles and layouts for 576 clean controls.

| Backend and engine                  | Listed whole | Altered whole | Altered with original predictions | Listed unsafe | Altered unsafe | Alarms |
| ----------------------------------- | -----------: | ------------: | --------------------------------: | ------------: | -------------: | -----: |
| Demo before, `b6743fd`              |        1,040 |         1,178 |                             1,040 |         1,111 |          1,253 |    118 |
| Demo with actor rule, `b3b27c6`     |           22 |           994 |                               875 |            22 |          1,059 |    141 |
| Demo with log boundaries, `3bf643a` |           14 |           616 |                               532 |            14 |            669 |    118 |
| Desktop before                      |            5 |             3 |                                 5 |            95 |            117 |    267 |
| Desktop with actor rule             |            0 |             3 |                                 4 |             4 |            111 |    272 |
| Desktop with log boundaries         |            0 |             0 |                                 1 |             2 |             33 |    267 |

The first change cut demo whole misses for **both** spellings. Yet the
gap between them rose from 138 to 972. With the original predictions
replayed on the altered spelling, 853 pairs changed from at least
partial coverage to wholly visible and none changed in reverse. This
contrast holds prediction spans, types and confidence fixed. It includes
any downstream effect of changing one letter. It does not isolate a
single lookup.

The second change allowed unfamiliar names in explicitly delimited
log entries and withheld field hints for ambiguous technical roles.
On the demo, the altered spelling in `INFO job=4 processed by … | result=ok`
went from 190 whole misses to zero, while bare `processed by …` stayed
at 175 of 576. On desktop, both spellings reached zero whole misses,
but the altered set still left identifying characters visible in 33
documents. Whole misses alone would conceal that difference.

The [data](audit-spellings.csv) include rules alone and both directions
of the paired comparisons. These are development results. We inspected
the first two runs before revising the rule. The perturbations are
synthetic, the same names recur, and the 32 controls do not establish
general precision. A further test could draw independent real-word
spellings and isolate the dictionary by withholding entries at lookup
time while leaving input text unchanged.

Reproduce with the [shipping setup](shipping.md). Control counts by
case are blank because the runner groups controls by layout only.

```sh
for rev in b6743fd b3b27c6 3bf643a; do
  dir=".benchmark/actors-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive 81d7250 scripts tests/fixtures | tar -xf - -C "$dir"
  for model in desktop demo rules; do
    LESHY_RUN="actors-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/spelling-score.ts" "$model" audit
  done
done
```

### Removing one field hint reproduced the fixed-prediction counts

We repeated the two actor rules above on the original, unchanged
spellings. In disposable copies of each engine, we removed only the
`isKnownPerson(text)` exception in `scanProcessors`. That exception
combines name shape, an everyday-word filter and a given-name lookup.
The change left the name dictionary available to other detectors and
kept all input bytes and model settings fixed.

| Demo, 3,456 original spellings | Whole | Unsafe |
| ------------------------------ | ----: | -----: |
| `b3b27c6`                      |    22 |     22 |
| Same engine without that hint  |   875 |    934 |
| `3bf643a`                      |    14 |     14 |
| Same engine without that hint  |   532 |    572 |

The 853 and 518 extra whole misses on unchanged input matched the
respective increases when we altered the spelling and kept the original
predictions. In the [ablation data](actor-ablation.csv), the two methods
agree on whole and unsafe counts in every reported layout and case group
across desktop, demo and rules. The 576 control output digests also
matched between each engine and its ablation. Desktop still depended on
the hint for partial coverage. At `3bf643a`, disabling it increased
unsafe documents from 2 to 32 while whole misses rose from 0 to 1.

This directly tests a specific branch on these templates. Agreement
of grouped totals does not prove that the same individual predictions
failed or that changing a letter always isolates a dictionary effect.
For these data, comparing the original and altered inputs with fresh
inference alone would attribute model sensitivity to the field rule.

To reproduce, use the preceding commands for the two affected revisions.
After extracting each archive, run the following
from the repository root, then run the same scorer. The edit applies
only to the archived file.

```sh
file="$dir/src/core/detect/records/assignments.ts"
sed 's/ \&\& !isKnownPerson(text)//' "$file" > "$file.tmp"
mv "$file.tmp" "$file"
```

## A new layout changed the apparent size of the gain

The [transfer comparison](transfer.md) measured only frozen revisions.
Changing how a stack trace with real arguments is treated accounted for
495 of 674 fewer whole misses on desktop, even though the layout
contributed just one sixteenth of the input documents. Omitting that
layout reduced the relative improvement from 56% to 28%. The direction
survived. In the demo the corresponding reductions were 23% and 13%.

Control damage moved in the opposite direction from the main validation
results. Desktop clean alarms increased by 163 on the new set. Of 192
new alarms, 89 came from the stack layout. There were 29 recoveries in
other layouts. This distinction matters because a clean document can
appear perfectly preserved when the scanner ignores all its arguments.
The older desktop pipeline missed 574 of 576 marked occurrences in the
same layout.

Report transitions for clean and mixed documents alongside per-layout
sensitivity to exclusion. The [counts](transfer-pairs.csv) and
[layout breakdown](transfer.csv) use related, deliberately difficult
synthetic messages. They do not estimate the frequency of these formats
in real workloads. The [reproduction procedure](transfer.md#reproduction)
keeps the original and revised model settings fixed.

## Canonical Unicode equivalence matters twice for address redaction

Two visually identical addresses can differ in the number of code
points. In NFD, for instance, the umlaut in `München` is a separate
combining mark. We compared each NFC input with its NFD equivalent.
We changed no other part of the text. Each pair was scrubbed in separate
documents under the same salt.

The [generator](../../scripts/studies/address-pairs.ts) selects 1,024
German and 1,024 Polish synthetic addresses whose Unicode forms differ.
We also constructed 1,024 US-style examples from 16 accented street names,
eight street suffixes and eight ASCII city names. Each appeared alone
after a parcel symbol and under an explicit JSON address key. That yields
6,144 pairs. The corpus deliberately enriches for decomposable letters.
Many examples share words and the postal combinations are synthetic.

| Backend and engine | NFC unsafe | NFD unsafe | Newly unsafe in NFD | Newly safe in NFD | Different replacements / both exact |
| ------------------ | ---------: | ---------: | ------------------: | ----------------: | ----------------------------------: |
| Desktop before     |         16 |      2,231 |               2,217 |                 2 |                       1,233 / 3,348 |
| Desktop after      |         16 |         17 |                   3 |                 2 |                           0 / 6,116 |
| Demo before        |         13 |        605 |                 592 |                 0 |                       1,747 / 4,945 |
| Demo after         |         13 |         13 |                   0 |                 0 |                           0 / 6,124 |
| Rules before       |         32 |      3,039 |               3,007 |                 0 |                       1,081 / 3,071 |
| Rules after        |         32 |         32 |                   0 |                 0 |                           0 / 6,112 |

**Detection.** All coverage losses were in the unkeyed inputs. At
`8a54d67` the address patterns could break at a combining mark. At
`be95762` they allow combining marks without normalizing the source
or moving offsets. Each backend's prediction digest was identical
between engine revisions. This comparison does not imply identical
model predictions across the two Unicode forms. Five desktop pairs
still changed safety status, in opposite directions, even though the
net difference was only one.

**Generation.** Even when both addresses had an exact replacement,
the pseudonyms could differ. Derivation already used a normalized seed.
Automatic locale selection still inspected the original spelling. For
889 of 1,024 keyed German pairs the original locale function selected
German for NFC and English for NFD. On the demo and with rules alone,
all 889 produced different fakes. Desktop had exact spans on both sides
of 974 pairs. Of these, 841 changed locale and produced different fakes.
The revised engine supplies NFC to both operations.
The [full data](address-pairs.csv) count exact matches by type and source
bounds. The column `rawLocaleChanges` compares the original strings
using the locale function directly, even on the revised engine.

**Consistency does not guarantee locale accuracy.** Among the constructed
US-style keyed pairs, 192 selected Polish for NFC and English for NFD
when passed directly to the locale function. The revised engine therefore
consistently selects Polish for those street names. The US set uses a
small repeated vocabulary. The fraction does not estimate how often
a real US address receives the wrong locale. A follow-up should compare
postcode and state evidence against isolated letter markers across
countries.

Reproduce with the [shipping setup](shipping.md). To check which raw
locales changed, take each keyed pair from `addressPairs()`, slice each
input at its own gold offsets and call `localeFor` on the two slices.

```sh
for rev in 8a54d67 be95762; do
  dir=".benchmark/address-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive 0f05d01 scripts tests/fixtures | tar -xf - -C "$dir"
  for model in rules demo desktop; do
    LESHY_RUN="address-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/address-score.ts" "$model"
  done
done
```

## Matching benchmark totals can hide different redactions across runtimes

GLiNER X-Small fully covered 775 of 810 marked values on the 600 fresh
edition one documents in both native Node and Electron at `3f3e7aa`.
**They disagreed on which values.** One mark gained full coverage
in Electron and one lost it. The scrubbed text and typed source spans
differed in 15 documents. The set of documents with identifying
characters left was identical. The starting engine at `86b61df` also
gained one mark and lost one, with 16 different outputs and the same
739 fully covered marks in aggregate.

On the 2,505 validation documents the candidate produced 60 different
outputs across the two runtimes. Native inference left identifying
characters in 139 documents and Electron in 136. Four documents became
safe by this measure and **one became unsafe**. Likewise, three clean
alarms disappeared and one appeared. A lower total can hide a new
disclosure. When comparing an offline benchmark with a shipping runtime,
pair the documents in both directions and check individual marks as
well as the final text. See the [paired results and output digests](renderer.csv).
Each row compares a worker with native inference at the same revision.

### Isolating the runtime

We ran the same GLiNER detector and resolver inside Node, alternating
native ONNX and single-thread WebAssembly on each edition one input.
On both revisions, the combined digest of the 600 WebAssembly scrub
results matched Electron exactly. Clearing the desktop window cache
before every candidate document also reproduced the original worker
digest. The difference therefore reproduced without Electron or
cross-document cache reuse.

| Documents with a difference, out of 600                            | Starting engine | Candidate |
| ------------------------------------------------------------------ | --------------: | --------: |
| Semantic predictions including scores                              |             553 |       553 |
| Predicted boundaries or labels, ignoring scores                    |              72 |        72 |
| Final scrub results                                                |              16 |        15 |
| Final results that differed despite matching boundaries and labels |               2 |         2 |

The last row is a subset of the previous row. Two candidate results
changed when only the prediction scores differed. Of the 72 documents
with different predicted boundaries or labels, 59 produced matching
final results. Comparing only the thresholded spans misses changes
caused by downstream uses of confidence. Comparing only raw predictions
overstates how often the user sees different text. These measurements
do not identify the numerical operation responsible.

The demo provides a second check. Newmean Small in Chromium reproduced
the native scrub result for every input on both sets and both revisions.
The two models use different architectures, weights and decoding logic.
This experiment cannot attribute the difference to one of those factors.

### Reproduction and limits

We used Apple silicon, Node 24.18.0, both ONNX Runtime packages at 1.27.0,
Electron 44.12.2, Playwright 1.63.0 and headless Chromium 153.0.8010.12.
The desktop build used six WASM threads with cross-origin isolation.
The demo used one thread and local responses from its compressed assets.
Each run sent sequential requests to a new production worker in corpus
order. A model warning or error failed the run. The script compares a
second pass through native inference and writes only aggregate data.
It bypasses interactive editing, rendering and export. The
[renderer smoke tests](../../e2e/smoke.spec.ts) exercise those paths
on a few inputs. This is an accuracy check on synthetic text on one
machine. The validation set has been used repeatedly during development.

Use the [shipping prerequisites](shipping.md#reproduction) and
[optional Playwright setup](../development.md#test-the-renderer).
For each revision, stage the app from that revision and use the same
`scripts`, `tests/fixtures` and [renderer runner](../../e2e/renderer-study.ts)
from `2467499`. Include the model manifests, local model assets and
the dependency install. Rebuild before measuring. The desktop and PWA
builds share an output directory. The [Node control](../../scripts/studies/wasm.ts)
uses the pinned edition one inputs and verifies the desktop model files.

```sh
npm run desktop:build
npm run demo:build
export LESHY_LOAD=unknown
for model in desktop demo; do
  LESHY_RUN="worker-$model-fresh" node --import ./scripts/record-timing.ts e2e/renderer-study.ts "$model"
  LESHY_RUN="worker-$model-valid" node --import ./scripts/record-timing.ts e2e/renderer-study.ts "$model" --validation
done
LESHY_RUN=worker-clear node --import ./scripts/record-timing.ts e2e/renderer-study.ts desktop --forget
LESHY_RUN=node-wasm node --import ./scripts/record-timing.ts scripts/studies/wasm.ts
```

## A false positive can protect part of an unrelated identity

In the rules-only path, `reviewer="Email Worker" category="Reef Works"`
produced two replacements in the [development study](../../scripts/studies/precision.ts).
The person detector mistook the service label for a name. The
[variant matcher](../../src/core/detect/variants.ts) then treated `Works`
as an inflection of `Worker`. Rejecting the label in the person detector
exposed the rest of the company. The document already leaked `Reef`, so
the count of unsafe documents stayed the same.

We compared two placements of the same role check on 51,840 synthetic
development records, including 10,368 clean controls. Each cell gives
the baseline, rejection during detection and rejection after resolving
repeats, in that order. Both models used native CPU inference. Each
comparison reused the same predictions across the three engines.

| Pipeline       | Clean documents changed | Documents with identifying text left | Entirely exposed mentions |
| -------------- | ----------------------: | -----------------------------------: | ------------------------: |
| GLiNER X-Small |   6,674 / 5,892 / 5,960 |                     5,286 throughout |     4,365 / 4,365 / 4,365 |
| Newmean Small  |   4,311 / 3,465 / 3,593 |                    17,795 throughout |  18,283 / 18,289 / 18,283 |
| Rules          |     1,678 / 802 / 1,096 |                    28,894 throughout |  34,610 / 34,628 / 34,610 |

Early rejection exposed 30 previously covered UTF-16 code units with
Newmean and 90 with rules. Late rejection exposed zero across all three.
It retained some false alarms, including labels with independent evidence
of an identity. We kept the late check. For filters that change the seeds
available to a second detector, compare source offsets within each mention.
Even a per-document comparison of which documents leaked would have missed
these losses. Preserving an incidental match still leaves a partial leak.
The constructed vocabulary includes near collisions, so these frequencies
do not estimate their prevalence in user logs.

To reproduce, use the [paired runner](../../scripts/studies/paired.ts) with
the local dependencies and verified model assets. In an empty directory
under `.benchmark`, stage `src/core` and `leshy.config.ts` from `042fbd5`
as `base` and from `ab4ef6f` as `late`, using `git archive`. Copy `late` to
`early`, restore `src/core/detect/resolve.ts` from `4439a93` there and import
`isRoleLabel` alongside `isOperationalLabel` in `detect/detectors/person.ts`.
In `acceptsRole`, reject when `isOperationalLabel(value) || isRoleLabel(key, value)`.
The remaining role field helper extraction has no effect on the predicate.
Run from the project root, substituting the stage paths and setting
`LESHY_LOAD` per the [timing protocol](timing.md).

```sh
for model in rules desktop demo; do
  for stage in early late; do
    LESHY_RUN="roles-$model-$stage" node --import ./scripts/record-timing.ts \
      scripts/studies/paired.ts "$model" explore .benchmark/roles/base ".benchmark/roles/$stage"
  done
done
```

## Wording matters even when the log format stays fixed

The status filter in `a15c3b9` removed every observed clean alarm on
the messages used to develop it. Changing only their wording reduced the
fraction of alarms removed to **27% with GLiNER X-Small and 28% with
Newmean Small**. These are native CPU runs against the resolver in
`06a0504`. Both versions received identical model predictions for each
input. The model ran again for the reworded inputs.

| Model          | Wording     | Clean records changed before / after | Statuses changed next to a person before / after |
| -------------- | ----------- | -----------------------------------: | -----------------------------------------------: |
| GLiNER X-Small | Development |                            1,424 / 0 |                                          833 / 0 |
| GLiNER X-Small | Reworded    |                        1,368 / 1,002 |                                        794 / 595 |
| Newmean Small  | Development |                              582 / 0 |                                          370 / 0 |
| Newmean Small  | Reworded    |                            566 / 409 |                                        377 / 285 |

Each column has 2,160 opportunities per row. We used 12 messages each
in English, Polish, German, Spanish, French and Italian, ten layouts and
three casing or context variants. The second set keeps the same offsets
before the message, wrapper, case transformation and accompanying names.
It omits the duplicated person-only inputs. Adding ` GmbH` to each phrase
tests whether the filter suppresses part of a company name. Neither run
exposed a previously covered marked character. Existing misses remain,
including partial company names.

The change also recognizes a test runner's `FAIL` prefix. Excluding that
layout, the new wording still reduced the benefit to 302 of 1,168 alarms
for GLiNER and 151 of 549 for Newmean. We wrote the additional phrases
after freezing the filter, with knowledge of the rules. Some change the
meaning slightly. These synthetic phrases are related, and the proportions
do not estimate general accuracy or differences between language populations.
A format-only split can overstate how well a phrase list will work on
different applications. Vary wording independently when testing such a rule.

To reproduce, stage the two revisions' `src/core` and `leshy.config.ts` in
`.benchmark/status/before` and `.benchmark/status/after`. Use the current
[paired runner](../../scripts/studies/paired.ts) with local dependencies
and verified weights. Set `LESHY_LOAD` per the [timing protocol](timing.md).
Compare `falseAlarms`, `mixed` and `changes.lost`. For the sensitivity check,
omit rows with `format === "spec"` from the
[generator](../../scripts/studies/statuses.ts).

```sh
for model in desktop demo; do
  for suite in statuses reworded; do
    LESHY_RUN="status-$model-$suite" node --import ./scripts/record-timing.ts \
      scripts/studies/paired.ts "$model" "$suite" .benchmark/status/before .benchmark/status/after
  done
done
```

## A surname can change an earlier label beyond the model window

Changing only the last surname in a log changed redactions in the
first message even when every model prediction there stayed identical.
In one pair, `{"menu":"Current Branch","active":true}` precedes
`full_name="Nina Moreno"`.
Changing the surname to `Branch` gives the repeat matcher a reason to
rewrite part of the menu. Adding 72 intervening log lines preserves this
effect. In a streaming editor, invalidating only model windows near the
edit could leave obsolete replacements in the preview.

We crossed 24 deliberately chosen word collisions with eight layouts,
four types of initial text, three distances and two surnames. The
[4,608 records](../../scripts/studies/distance.ts) include technical
labels, people with matching and unrelated surnames, and companies whose
names extend the labels. Line templates differ in letters so digit-based
compaction leaves the padding intact. The following counts are for the
192 technical label pairs at each of 24 and 72 intervening lines. The two
distances gave identical counts. Each row counts labels newly touched
when the last surname changed. A label already touched in both arms
does not contribute.

| Pipeline               | Before (`f2d2708`) | After (`c836592`) | Pairs with changed first-message predictions |
| ---------------------- | -----------------: | ----------------: | -------------------------------------------: |
| GLiNER X-Small, native |                 61 |                40 |                                            0 |
| Newmean Small, native  |                 82 |                60 |                                            0 |
| Rules only             |                112 |                82 |                                     No model |

For comparison, with no padding, first-message predictions changed in
191 GLiNER and 37 Newmean pairs. This comparison includes scores, so
a changed prediction need not change a boundary. The unchanged predictions
at a distance and the rules-only effect point to postprocessing. The
resolver follows names across the whole input, even when the model cannot
see both occurrences together. We now skip isolated surname propagation
inside recognized control captions and recognize more of those captions.
Full-name matches still apply. The change uncovered zero previously masked
gold code units on these records. It leaves collisions in ambiguous contexts
where a matching name could identify someone. These constructed surnames
measure susceptibility, not frequency in user data.

Stage `src/core` and `leshy.config.ts` from the two revisions under
`.benchmark/distance/before` and `.benchmark/distance/after`. With verified
local assets and `LESHY_LOAD` set per the [timing protocol](timing.md), run

```sh
for model in rules desktop demo; do
  LESHY_RUN="distance-$model" node --import ./scripts/record-timing.ts \
    scripts/studies/paired.ts "$model" distance .benchmark/distance/before .benchmark/distance/after
done
```

Compare `before.distance` and `after.distance` at `24/0` and `72/0`.
The [scorer](../../scripts/studies/distance-score.ts) compares all model
entries starting in the first message and counts changes in both directions
at the marked position. For a check independent of the model, use
`tests/context.test.ts` with the same label and an unrelated field.

## A false match on a namespace can hide the first argument from the scanner

In `Mail::Dispatcher.call(phone: "3176021")`, the key scanner read
`Mail` as an email field and `:Dispatcher.call(phone:` as its value.
The scanner resumed after the colon of `phone:`, leaving the number
unprotected by the phone field rule. Inserting `id: 42, ` before
`phone:` shifted the error to the inert argument. Discarding the bad
email match after scanning would preserve the method name but would
still miss the phone number.

We generated [400 matched pairs](../../scripts/studies/qualified.ts)
from five call layouts, ten namespaces and eight fields. The only change
in each pair was the insertion. The table counts documents with any
identifying part of the one marked value exposed. Each column has 400
documents per pipeline.

| Pipeline               | First argument before | Second argument before | First after | Second after |
| ---------------------- | --------------------: | ---------------------: | ----------: | -----------: |
| Rules only             |                   300 |                      0 |           0 |            0 |
| GLiNER X-Small, native |                   149 |                      0 |           0 |            0 |
| Newmean Small, native  |                   167 |                      0 |           0 |            0 |

In each position, the rules changed code before the argument in 288
documents. More documents leaked in first position because a leading
log label can also consume an argument without producing a replacement.
For example, `trace: Mail::Loader.run(...)` gave the scanner the
unrecognized key `trace`. The two model pipelines compensated for
some missing fields. The effect with the model disabled establishes
that model context alone cannot explain this sensitivity to position.

The [scanner](../../src/core/detect/keyContext.ts) now resumes at
the opening parenthesis for recognized qualified calls. It still
scans ambiguous inputs such as `name::Smith` and `ip:::1` as data.
Neither position lost any previously covered gold code units.
These are development probes deliberately concentrated on name
collisions. They measure a failure mechanism, not its prevalence.
Deeply nested expressions and arbitrary language syntax remain outside
the recognizer's scope.

To reproduce with verified local assets, set `LESHY_LOAD` according to
the [timing protocol](timing.md) and run

```sh
for rev in b3b5db4 ff41efc; do
  dir=".benchmark/qualified/$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
for model in rules desktop demo; do
  for suite in qualified-first qualified-second; do
    LESHY_RUN="$suite-$model" node --import ./scripts/record-timing.ts \
      scripts/studies/paired.ts "$model" "$suite" \
      .benchmark/qualified/b3b5db4 .benchmark/qualified/ff41efc
  done
done
```

Compare `before.unsafeDocuments`, `after.unsafeDocuments` and
`changes.lost`. The `mixed` count records whether the code preceding
the arguments changed.

## Whitespace normalization can look safe when positive and negative examples use different words

We tried collapsing repeated spaces before deciding whether a delimited
phrase was a known interface label. On the [51,840 development
records](../../scripts/studies/precision.ts) the change removed 575
false alarms with native GLiNER X-Small and 227 with native Newmean Small.
Neither pipeline lost a marked character. This set includes companies
such as `Cache Worker GmbH`, but it does not systematically put the same
unsuffixed text on both sides of the classification decision.

We repeated the comparison on [7,680 development records](../../scripts/studies/homonyms.ts)
with 40 phrases, four spellings, eight layouts and six fields. We assigned
each phrase to three control fields and three business fields. For example,
`Read  Only` describes a command in one record and a synthetic trading name
in another. All losses occurred in unquoted headers. In this version the
key scanner saw only the first word of the value. The interface matcher
could recognize both words across the extra space, so it could suppress
a prediction that the field logic had missed.

| Native pipeline | Change            | Clean records changed | Records with exposed values | Records losing coverage | Gold code units lost |
| --------------- | ----------------- | --------------------: | --------------------------: | ----------------------: | -------------------: |
| GLiNER X-Small  | Before            |                 1,507 |                         896 |                       0 |                    0 |
| GLiNER X-Small  | Collapse spaces   |                 1,480 |                         896 |                       7 |                   34 |
| GLiNER X-Small  | Use field context |                 1,216 |                         888 |                       0 |                    0 |
| Newmean Small   | Before            |                   989 |                       1,286 |                       0 |                    0 |
| Newmean Small   | Collapse spaces   |                   964 |                       1,290 |                       5 |                   52 |
| Newmean Small   | Use field context |                   738 |                       1,273 |                       0 |                    0 |

Each pipeline saw 3,840 clean and 3,840 sensitive records. GLiNER lost
the last protection on seven names while its count of exposed documents
stayed at 896. All seven had been partly exposed before the change.
The field-aware version combines a wider command grammar in control
metadata with recognition of unquoted party values. The last row for
each model measures those changes together. The labels deliberately
assume that business fields contain names, even though a real vendor
field may name a technical component. These figures describe a stress
test and cannot estimate user traffic.

To reproduce, archive `930f535` and `5812467` as in the previous entry.
Make a second copy of `930f535`. In that copy only, change the call
`isInterfaceLabel(match[1]!)` in `operationalRanges` to
`isInterfaceLabel(match[1]!.replace(/ +/g, " "))`. Run
`scripts/studies/paired.ts` with `930f535` as the baseline, each candidate
as the comparison directory and the suites `explore` and `homonyms`.
Compare `falseAlarms`, `unsafeDocuments`, `changes.lossDocuments` and
`changes.lost`. Use the same model assets and timing recorder for both.

## Masking a type can leave its value visible

In `const username: string = "cupcake27"`, a scanner that consumes the
first value after a colon can redact `string` and leave `cupcake27`
intact. A protobuf field number can take the same place. With the model
disabled at `042fbd5`, Leshy changed **all 864** clean declarations in the
[development probes](../../scripts/studies/declarations.ts). It also
left the entire marked value visible in **420 of 504** typed initializers.
The failures split evenly across the seven initializer layouts, with
60 misses in 72 examples of each. In the 1,728 examples with a separate
JSON value before or after a declaration, all marked values were covered.

The same parser change improved both measurements. Leshy now recognizes
a limited set of type and schema contexts and passes the literal default
to the detector for the declared field. This distinction matters for
credentials that look like types. The probes include `{"username":"string"}`
as data.

| Pipeline                    | Clean declarations changed before / after | Typed initializers with exposed values before / after |
| --------------------------- | ----------------------------------------: | ----------------------------------------------------: |
| Rules                       |                                  864 / 18 |                                               420 / 0 |
| GLiNER X-Small, native      |                                  864 / 19 |                                               174 / 0 |
| GLiNER X-Small, WebAssembly |                                  864 / 19 |                                               174 / 0 |
| Newmean Small, native       |                                  864 / 19 |                                               316 / 0 |
| Newmean Small, WebAssembly  |                                  864 / 19 |                                               316 / 0 |

The equal GLiNER totals hide **ten disagreements** about which
initializers were unsafe. Before the change, five were exposed only in
native inference and five only in WebAssembly. In all 3,240 probes, 56
complete result hashes differed between backends before the change and
one differed afterward. Both backends used the same weights in Node.
This comparison does not isolate a particular operator or rounding
difference. Comparing document IDs or paired outcomes catches differences
that an aggregate score, even a count of fully exposed values, can miss.

These probes deliberately use sensitive field names in short synthetic
snippets. They repeat twelve fields and six wrappers, so the counts do
not represent independent samples or the prevalence of declarations in
logs. The rules still flag some password annotations through a separate
detector for secrets in prose. The study does not cover arbitrary
expressions, nested schemas or truncated defaults.

To reproduce, use verified local assets and set `LESHY_LOAD` according to
the [timing protocol](timing.md). The first loop compares runtimes at a
fixed revision. The second keeps predictions fixed across revisions.

```sh
for rev in 042fbd5 d42049c; do
  dir=".benchmark/declarations/$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  LESHY_RUN="runtime-$rev" node --import ./scripts/record-timing.ts \
    scripts/studies/paired.ts desktop declarations "$dir" --compare-wasm
done
for model in rules desktop wasm demo demo-wasm; do
  LESHY_RUN="defaults-$model" node --import ./scripts/record-timing.ts \
    scripts/studies/paired.ts "$model" declarations \
    .benchmark/declarations/042fbd5 .benchmark/declarations/d42049c
done
```

Compare `changes.newUnsafe` and `changes.resolvedUnsafe` for the
two directions of disagreement. The full result hash includes
replacement metadata, so a different hash need not mean different
coverage.

## The same visible name can have different redaction coverage

We compared canonically equivalent spellings such as `José` and
`Jose\u0301` (an actual combining acute accent in the second input).
Each pair in the [development study](../../scripts/studies/canonical.ts)
shares a phrase, capitalization and surrounding message. NFC composes
characters where possible. NFD represents them as a base character and
combining marks. We measured both through the whole engine at `c72e346`.

| Pipeline in Node            | Exposed in NFC | Exposed in NFD | Only NFC exposed | Only NFD exposed | Alarms NFC / NFD |
| --------------------------- | -------------: | -------------: | ---------------: | ---------------: | ---------------: |
| GLiNER X-Small, native      |            179 |            567 |               15 |              403 |        196 / 226 |
| GLiNER X-Small, WebAssembly |            180 |            566 |               16 |              402 |        194 / 222 |
| Newmean Small, native       |            443 |            443 |                0 |                0 |        156 / 156 |
| Newmean Small, WebAssembly  |            443 |            443 |                0 |                0 |        156 / 156 |
| Rules                       |          1,104 |          1,104 |                0 |                0 |          11 / 12 |

Each row covers 1,296 pairs with a person or company and 432 pairs with
a localized control message. A record counts as exposed if at least one
identifying letter or digit remains. The native GLiNER totals favor NFC
by 388 records, but a policy of always using the NFC result would lose
protection on 15 records where NFD caught the whole value. The probe
compares end-to-end inputs. It does not measure the effect of normalizing
just the model input and projecting its predictions back.

We also [compared the predictions](../../scripts/studies/canonical-score.ts)
after converting offsets to NFD coordinates. The comparison includes
type, detector, order and score. Native GLiNER predictions differed on
1,269 of 1,296 sensitive pairs. Newmean predictions agreed on all 1,296.
GLiNER's [word splitter](../../src/core/detect/semantic/gliner/processor.ts)
treats a combining mark as a separate token. Newmean's
[alignment code](../../src/core/detect/semantic/classifier.ts) can map
normalized tokens back to complete source graphemes. These are plausible
contributors. The models also differ in training, architecture and
tokenizers, so this comparison cannot attribute the gap to one component.

At `7083b54` the resolver can complete a partial word when the full span
or a neighboring word supplies evidence for a personal or business name.
It keeps the original prediction if extending it would overlap another
prediction or syntax. This recovered 38 native and 40 WebAssembly GLiNER
records in NFD, with no newly exposed marked characters and no extra
masking outside the marks in this study. Most of the gap remains.
The study uses 36 synthetic identities and 12 control messages in three
capitalizations and twelve layouts. The counts are sensitive to those
choices, especially the deliberate concentration of Latin accents.

To reproduce with verified assets and `LESHY_LOAD` set according to the
[timing protocol](timing.md), compare `before.canonical` with
`after.canonical`. For controls, a failure means any replacement.

```sh
for rev in c72e346 7083b54; do
  dir=".benchmark/spellings/$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
for model in rules desktop wasm demo demo-wasm; do
  LESHY_RUN="spelling-$model" node --import ./scripts/record-timing.ts \
    scripts/studies/paired.ts "$model" canonical \
    .benchmark/spellings/c72e346 .benchmark/spellings/7083b54
done
```

## Worker checks after the precision changes

At `d7bfd84` both built workers produced exactly the result digests
from replaying their respective single-threaded WebAssembly predictions
through the resolver in Node. This held on both the 600 edition-one
inputs and the 2,505 validation inputs. Native GLiNER was a different
control. Its output differed from Electron in 12 and 59 documents,
respectively. Clearing the desktop cache after each edition-one input
left the worker digest unchanged.

The [worker results](renderer.csv) compare the same models, asset
versions and runtimes as the `3f3e7aa` baseline. The production engine
at the start of this session (`042fbd5`) gave the same baseline digests.
Each cell gives the baseline followed by the new count.

| Worker and corpus    | Clean documents changed | Documents with exposed letters or digits | Non-sensitive UTF-16 units masked |
| -------------------- | ----------------------: | ---------------------------------------: | --------------------------------: |
| Desktop, edition one |                 96 → 66 |                                    1 → 1 |                     2,532 → 2,232 |
| Demo, edition one    |                 60 → 30 |                                109 → 103 |                         868 → 717 |
| Desktop, validation  |                156 → 84 |                                136 → 135 |                     3,541 → 2,677 |
| Demo, validation     |                191 → 75 |                                727 → 720 |                     2,669 → 1,612 |

Edition one contains 180 clean documents and 420 with marked values.
Validation contains 612 and 1,893. The exposure count uses the
[climbing scorer](../../scripts/climb/score.ts). The original edition
also counts punctuation and spaces when reporting partial coverage.
For example, Electron still left part of a marked span uncovered in
35 edition-one documents. Only one of those had a remaining identifying
letter or digit under the climbing scorer.

These are regression checks on repeatedly measured synthetic corpora.
They do not estimate how often a user will encounter a false alarm.
The runs shared the machine with other inference jobs. Use the earlier
renderer reproduction procedure at `d7bfd84` with `ELECTRON_RUN_AS_NODE`
unset. Compare the resulting worker digests with `after.outputs` from
`scripts/studies/paired.ts` on `fresh` and `validation` with `wasm` or
`demo-wasm`. The builds and workers use local assets. This comparison
does not measure interactive latency.

## Adding predictions can reduce the coverage of the final replacements

On 4,389 synthetic development documents that change under NFC, a
second GLiNER X-Small pass recovered hundreds of cases. Keeping every
original prediction and adding the new ones still reduced coverage of
some marked values. On native inference, for example, the resolver
covered the decomposed first name in `ENTRY: lukáš benda` before the
union and only `luka` afterward. The surname was already exposed, so
counting newly unsafe documents missed the loss of the letter `s`.

At `ad18c84` we held the input to the rules, resolver and generators
fixed. We ran inference on both the original and its NFC form, then
[projected](../../scripts/studies/projection.ts) normalized predictions
back to the original grapheme boundaries. The union kept the original
prediction when offsets and detector matched. The containment variant
added only projected spans enclosing an original hit from the same
detector. Both variants resolved the combined candidates once.

| GLiNER runtime | Predictions | Newly safe | Newly unsafe | Documents losing coverage | Marked units lost | Clean alarms cleared / added | Extra unmarked units covered |
| -------------- | ----------- | ---------: | -----------: | ------------------------: | ----------------: | ---------------------------: | ---------------------------: |
| Native         | NFC alone   |        507 |           29 |                        77 |               530 |                      68 / 39 |                        1,169 |
| Native         | Union       |        485 |            0 |                         7 |                13 |                       0 / 26 |                          708 |
| Native         | Containment |        290 |            0 |                         0 |                 0 |                        0 / 4 |                          234 |
| WebAssembly    | NFC alone   |        502 |           31 |                        76 |               530 |                      66 / 39 |                        1,261 |
| WebAssembly    | Union       |        478 |            0 |                         5 |                11 |                       0 / 25 |                          689 |
| WebAssembly    | Containment |        287 |            0 |                         0 |                 0 |                        0 / 4 |                          225 |

Safe means no identifying letters or digits remained under the climbing
scorer. Lost and extra UTF-16 units are counted at their original offsets
without subtracting gains elsewhere. Some lost units are separators or
combining marks. The comparison shows that the resolver can change
earlier boundaries when given additional candidates. It does not isolate
a single resolver stage. An alternative worth testing is to extend the
resolved intervals directly, subject to the same preservation rules.

The sample deliberately overrepresents decomposed text. It draws from
development (excluding regression probes), contexts, transfer, statuses,
precision and canonical spelling cases. These are correlated templates,
not independent users. We kept the single pass. Even containment added
false alarms, and the experiment did not measure the latency of a second
inference pass on a quiet machine.

Reproduce at `ad18c84` with the local model assets. The input digest
is `c4aa0fa2ee0184eb2b30c6d45793f790ce2a4fb981b8d65448c494d76b427892`.

```sh
for model in desktop wasm; do
  LESHY_LOAD=shared LESHY_RUN="projection-$model" node --import ./scripts/record-timing.ts \
    scripts/studies/project-inference.ts "$model"
done
```

## Moving a harmless counter can reveal a field scanner bug

Place `full_name=Lina Berg` immediately below `Details:`, then insert
`seq=74` between the two lines. In the first layout the old scanner
treated the start of the assignment as the value of `Details`. In the
second it consumed the counter instead. The model sometimes recovered
the name, so the rules-only comparison makes the effect easier to see.

The [heading study](../../scripts/studies/headings.ts) moves a counter
from after a field to before it. Each position has 1,280 documents with
a marked value and 768 clean controls across 16 headings and eight
layouts. The table counts documents with at least one exposed identifying
letter or digit at each position. The last column combines the two
positions for false alarms on the 1,536 clean documents.

| Backend             | First / second before | First / second after | Clean alarms before → after |
| ------------------- | --------------------: | -------------------: | --------------------------: |
| Rules               |              860 / 32 |              32 / 32 |                     319 → 0 |
| GLiNER native       |              338 / 17 |              17 / 17 |                   410 → 116 |
| GLiNER WebAssembly  |              348 / 16 |              17 / 16 |                   408 → 114 |
| Newmean native      |               392 / 0 |                0 / 0 |                     321 → 6 |
| Newmean WebAssembly |               392 / 0 |                0 / 0 |                     321 → 6 |

The rules alone left 844 sensitive values completely visible in the first
position before the change, zero in the second. Afterward neither position
had a completely exposed value. Partial exposures remain. The model
comparisons use the same predictions before and after the code change
for each input. Moving the counter can itself change those predictions.

An unrestricted restart at any apparent assignment creates a separate
problem. In `password:` followed by `id=alice`, recognizing a second
field allowed the database-ID preserve rule to expose part of the
password. The [regression cases](../../tests/context.test.ts) cover
this interaction. The scanner now recognizes a bounded set of nested
fields and keeps ambiguous outer values covered. Unknown child keys can
still be missed. These synthetic development probes measure sensitivity
to layout, not prevalence in logs.

Reproduce with the [paired comparison](../../scripts/studies/paired.ts)
at `35b382b` using exported engine directories for `e01a00c` and
`35b382b` in that order. Run each backend on `headings-first` and
`headings-second`. The unseparated `headings` suite also reports
source-offset losses, which were zero on all five backends.

## Terminal colors can hide values even when applied only to keys

In a [paired terminal study](../../scripts/studies/terminal.ts), adding
SGR codes around the key alone increased the number of documents with an
exposed identifying letter or digit from 48 to 623 of 864 with GLiNER
WebAssembly. The visible strings and the sensitive values were identical.
The rules-only pipeline went from 97 to 672, so model behavior alone
cannot explain this difference. When the reset separates `full_name` from
`=`, the assignment scanner no longer sees a complete key. A prediction
can also include the end of the reset and the separator, such as `0m=`.

We varied the color placement for 1,248 inputs, including 384 clean
controls. Each row gives the counts at `35b382b` and `672dc1c`. Both
model columns use WebAssembly. A value interrupted by a style change has
two gold ranges. The document score remains comparable across placements.

| Colored part       | GLiNER exposed | Newmean exposed | Rules exposed | GLiNER clean alarms | Newmean clean alarms |
| ------------------ | -------------: | --------------: | ------------: | ------------------: | -------------------: |
| None               |        48 → 48 |         15 → 15 |       97 → 97 |               7 → 7 |              15 → 15 |
| Diagnostic message |        94 → 94 |           3 → 3 |       96 → 96 |            110 → 85 |                7 → 0 |
| Key                |       623 → 78 |        238 → 11 |      672 → 97 |            122 → 23 |              17 → 17 |
| Value              |       383 → 96 |        340 → 70 |      384 → 97 |             105 → 8 |                8 → 8 |
| Prefix of value    |       480 → 89 |        480 → 97 |      480 → 97 |             14 → 10 |               11 → 9 |

The additional [rules pass](../../src/core/detect/terminal.ts) sees
visible text. It maps source detections into those coordinates, keeps
uncovered evidence and maps the combined spans back. The model still
reads the original input. The large residual difference between coloring
the message and leaving it plain shows the limits of fixing the field
scanner alone.

Measure style preservation separately. The [terminal scorer](../../scripts/studies/terminal-score.ts)
compares the ordered list of SGR commands in input and output. GLiNER
changed the list in 2,117 documents before and zero after. Newmean went
from 1,350 to zero and rules from 1,344 to zero. A reset inside a name
is now emitted after its replacement. The ordinary excess metric still
counts the reset as covered. Excluding control sequences, GLiNER covered
4,478 → 3,177 non-sensitive UTF-16 units and Newmean 2,052 → 1,875.
Neither version masked visible non-sensitive units with rules alone.

Reproduce with `scripts/studies/paired.ts` at `672dc1c`, running
`wasm`, `demo-wasm` and `rules` on `terminal` with the two engine
directories above. Inspect `before.terminal` and `after.terminal`.
This is a development experiment with repeated templates. It tests SGR
styling, not cursor motion, terminal emulation or rendered pixel equality.

## A clock prefix can reverse the error on a log line

Adding `08:33 ` before `Accès Refusé: retry` puts a diagnostic into the
same position as a chat speaker. We varied the prefix on 1,512 synthetic
lines across seven languages. Each placement includes 504 clean controls,
504 speakers, 252 names in a field following the heading and 252 trading
names repeated in a company field. The latter two groups had zero exposed
documents before and after the change.

| Prefix                      | Rules clean alarms | GLiNER clean alarms | Newmean clean alarms | Exposed speakers (rules / GLiNER / Newmean) |
| --------------------------- | -----------------: | ------------------: | -------------------: | ------------------------------------------: |
| None                        |              0 → 0 |              58 → 0 |               60 → 0 |                             504 / 122 / 295 |
| Hours and minutes           |            332 → 0 |             379 → 1 |              339 → 0 |                                   0 / 0 / 0 |
| Bracketed with seconds      |            332 → 0 |             384 → 1 |              346 → 0 |                                   0 / 0 / 0 |
| Seconds and colored heading |            332 → 0 |             360 → 0 |              334 → 0 |                                   0 / 0 / 0 |

Counts compare `bd770a8` with `131e9bd` using WebAssembly for both
models. Speaker exposure was unchanged. For each timestamped placement
the original rules alone flagged 0/168 sentence-case messages, 164/168
title-case messages and 168/168 uppercase messages. The uppercase variant
also uses decomposed accents, so that comparison cannot isolate case.

The [filter](../../src/core/detect/statusMessages.ts) checks complete
headings after repeat detection and looks for the same words outside the
headings. A real speaker or company with a status phrase as its only
identifier can still be mistaken for an event. These are development
templates with a deliberately selected vocabulary. They measure the
interaction of cue, wording and position, not error rates in real logs.

Reproduce with [paired.ts](../../scripts/studies/paired.ts) at `131e9bd`
on `clocks-plain`, `clocks-minute`, `clocks-second` and `clocks-color`
for `rules`, `wasm` and `demo-wasm`. The [generator](../../scripts/studies/clocks.ts)
stores the case variant and layout in the fourth and fifth parts of each ID.

## A false alarm can be the only detector protecting a repeated credential

The [revision study](../../scripts/studies/revisions.ts) pairs ordinary
Git metadata with credentials that look like object IDs. In one layout
the same synthetic hex string appears on a `commit` line and in
`api_key=`. We mark both copies sensitive. In another the values differ,
so only the key should change. This intentionally artificial collision
tests precedence when an otherwise public identifier becomes a credential.

| Engine using GLiNER WebAssembly            | Changed clean documents / 1,440 | Exposed repeated credentials / 288 |
| ------------------------------------------ | ------------------------------: | ---------------------------------: |
| Before (`84ad1bf`)                         |                             717 |                                106 |
| Git filters alone                          |                               6 |                                288 |
| Filters and credential repeats (`4740ea3`) |                               6 |                                  0 |

Without repeat handling, filtering Git syntax uncovered 9,296 previously
covered UTF-16 units in 182 documents. The model had masked those copies
without needing the API key field. Newmean WebAssembly already missed all
288 repeats, so the same ablation showed zero regressions there. Always
report the baseline miss count alongside a count of new failures.

Two other collisions explain the six residual alarms. Five layouts reuse
one object ID whose numeric suffix satisfies the German tax ID validator.
Another ID ends in digits that pass the card validator when joined with
the file mode. The rules retain those matches. A weaker phone match across
the ID and mode can be rejected on a complete Git index line. Reuse across
templates means six affected documents do not represent six independent
events.

Reproduce with [paired.ts](../../scripts/studies/paired.ts) at `4740ea3`
on `revisions` using `wasm` and `demo-wasm`. For the middle row, start
with an export of `84ad1bf` and replace only `src/core/detect/codeNoise.ts`
and `src/core/detect/detectors/phone.ts` with their versions at `4740ea3`.
All exposed GLiNER documents on this development set were in the repeated
credential layout. At `4740ea3` the repeat rule covered whole, case-sensitive tokens
of 16 to 256 ASCII letters, digits, hyphens or underscores with at least
one letter and digit. This sampling missed a boundary case. Substituting
`deadbeef` repeated eight times and injecting a person prediction for
the first occurrence uncovered a copy that `84ad1bf` had protected.
The [regression tests](../../tests/revisions.test.ts) now cover hexadecimal
tokens with only letters or only digits and abbreviated IDs. This study
does not establish safety for arbitrary passwords or transformed credentials.

## Caption detection can affect a person in a different table

The demo previously covered both words of `Job Taylor` in the following
synthetic input. Recognizing `JOB WORKER` as a caption before resolving
repeats left only `Taylor` covered.

```text
id;category;active
42;"JOB WORKER";true
id;full_name;active
43;extra;"Job Taylor";false
```

The first data row under `full_name` has one extra cell. The scanner
rejected the table, so the first name depended on the earlier match.
An early filter reduced the native demo's total exposed documents from
54 to 39 but newly exposed three documents. It lost 12 marked UTF-16
units across four inputs. One was already partially exposed. Counting
only newly unsafe documents would miss that loss.

At `34392c6` the scanner checks each caption row against its numeric
and boolean columns. It filters detections after resolving repeats.
A malformed first row with a leading counter can supply a name-shaped
value aligned from either end. The next line remains available to the
outer scanner. A full trading name repeated elsewhere can still cause
both occurrences to change, even if one is a caption.

Reproduce with [paired.ts](../../scripts/studies/paired.ts) on `columns`
between `0b9df37` and `34392c6`. The [generator](../../scripts/studies/columns.ts)
produces 5,760 development inputs with 1,152 clean controls. GLiNER
WebAssembly changed 609 → 173 controls and exposed 14 → 0 documents.
Newmean WebAssembly changed 380 → 94 and exposed 54 → 0. The rules
alone exposed 512 → 0, including 416 names on misaligned rows. No
marked units lost coverage. These are repeated layouts with a small
vocabulary. The early filter was a discarded development trial. To test
its mechanism, remove the first table from the example and compare the
second table's detections at `0b9df37` with and without that context.
In that check, native Newmean predicted only `Taylor` on the second table
in both versions of the input. Coverage of `Job` changed in the resolver.

## The case of a legal suffix can expose a different occurrence

Changing just `GmbH` to `GMBH` in a company field changed whether the
rules covered a shorter name elsewhere in the input. At `34392c6`,
252 of 400 synthetic documents with `GmbH` retained marked letters or
digits. With `GMBH` or `gmbh` the count was 144 in each group. Each
group used the same 16 names, five layouts, four short-name spellings
and one unrelated-name control per name and layout.

The variant matcher splits identifiers at case transitions before it
compares tokens with a list of company endings. That splits `GmbH` into
`Gmb` and `H`. A separate rule disallows whitespace between common words
to avoid treating prose as an identity. Both matter in this example.

```text
actor="System Service"
company="System Service GmbH"
```

At `4e803ed` the resolver also indexes the trading name after removing
a distinctive legal form from the original field. A keyed company can
supply an exact two-word technical name with spaces. It cannot turn
`will may` into a company mention merely because both words occur in
a company field. The rules left zero documents exposed in each of the
three groups. That does not make every repeat correct. For example, the
rules also covered the Maven message `BUILD SUCCESS` in the presence of
`company: Build Success GmbH`. This cost 130 extra non-sensitive UTF-16
units across ten development inputs in `diagnostics`.

The order of evaluation matters for interpreting these results.

1. Relative to `042fbd5`, the first candidate (`34392c6`) newly exposed 28
   documents on `echoes-confirm` with both native and WebAssembly GLiNER.
   It lost 328 marked units. The earlier development examples missed this.
2. Allowing spaces for exact service names backed by a company field
   recovered the 28. On the next 9,216 cases in `counterparts-confirm`,
   this discarded intermediate version reduced the native desktop's
   exposed count by 339 overall but newly exposed 25 documents. Native
   Newmean newly exposed 14. These two sets became regression checks.
3. After the suffix and technical-name fixes, neither set lost any
   previously covered units on either native model. On 3,280 additional
   `trading-forms-confirm` inputs with different names, frames and field
   order, native GLiNER went from 892 exposed documents to 9, and native
   Newmean from 1,309 to 52, with no new exposure. The layouts and names
   are synthetic and the suffixes repeat across splits.

Reproduce the case comparison with [paired.ts](../../scripts/studies/paired.ts)
on `rules` between `34392c6` and `4e803ed` using `trading-mixed`,
`trading-upper` and `trading-lower`. For the full comparison use
`042fbd5` as the baseline with the suites above. The intermediate counts
are trial observations. The [regression tests](../../tests/trading-names.test.ts)
isolate the two mechanisms and include negative cases.

## The position of a name in an accessibility snapshot matters

A field called `name` can identify a button, a person shown on the
button or both. The rules at `4e803ed` changed every one of 180 clean
controls where a button role immediately preceded a name field in a
test query, a log or JSON. They changed none of the other 540 clean
controls in the [same development set](../../scripts/studies/widgets.ts).
Replacing `name` with a different spelling does not address the case
where the accessible name is itself sensitive.

```text
role=button name="Remote Desktop" disabled=false
role=button name="Job Walker" disabled=false
role=button name="Remote Desktop" disabled=false
company="Remote Desktop GmbH"
```

Try the first and second lines separately, then the last two together.
At `e675148`, the first example stays intact. The second still changes
and the third covers both mentions of the trading name. The filter
requires a complete technical phrase in a recognized control. It runs
after resolving repeats and checks for uses outside the captions.

Adding this new generator also refuted a broader reading of the earlier
suffix result. At `4e803ed` the resolver still skipped the second index
when the token-based index discarded every distinctive word.
`User Group Ltd` left just `User`, which was too short. On the development
set, the desktop lost 55 marked units in five inputs compared with
`042fbd5`. The demo lost 16 units in two inputs, one already partially
exposed. The [short-name fix](../../tests/trading-names.test.ts) at
`c293920` allows the complete trading name to qualify independently.

Reproduce with [paired.ts](../../scripts/studies/paired.ts) on `widgets`
and `widgets-confirm`, comparing `042fbd5` with `e675148`. The confirmation
set changed names, controls, layouts and the organization field. On its
720 clean controls, WebAssembly GLiNER changed 505 → 0 and Newmean
350 → 4. Across all 3,240 documents, identifying exposures fell from
112 to zero and from 426 to 28 respectively. Neither lost marked units.
Both sets use a small vocabulary of common controls. Buttons showing
arbitrary user-generated text are outside the scope of this result.

## A replacement span can include styling that survives in the output

On `terminal`, comparing `042fbd5` with `e675148`, WebAssembly GLiNER
covered 1,464 additional unmarked source units across 392 documents.
All 1,464 belonged to color commands. The ordered commands in each
output matched the input. Counting all newly covered offsets as visible
damage would therefore overstate the change.

On `terminal-confirm`, 977 of 979 additional units were color commands.
The other two were visible, one in each of two inputs. The result was
different on the broader `highlight` suite. All 143 newly masked units
were visible, even though the number of documents with altered command
sequences fell from 6,303 to zero and visible excess fell from 41,189
to 20,594. Comparing only totals would hide those local losses.

Use the [paired comparison](precision.md#reproduction) on these three
suites with `wasm`. Compare `changes.damaged` with
`changes.visibleDamaged` and sum the groups in `after.terminal`. The
[scorer](../../scripts/studies/terminal-score.ts) checks ordered SGR
sequences with numeric and semicolon parameters. This does not test
how a terminal renders the replacement, other escape families or
arbitrary terminal state. The privacy check still includes every
annotated unit.

## Runtime disagreement can be larger on the second set of layouts

On two 51,840-document suites, switching from native GLiNER to Electron
moved the total number of exposed documents by only nine and five.
The underlying exposed sets differed by **251 and 209 documents**.
Likewise, two fewer false alarms on the second suite hid 62 new alarms
and 64 cleared alarms. These are comparisons between backends at fixed
engine revisions. The [engine comparison](precision.md) instead holds
the backend fixed.

| Native to Electron      | Different results | Newly exposed | Recovered | New alarms | Cleared alarms |
| ----------------------- | ----------------: | ------------: | --------: | ---------: | -------------: |
| Development, `4e803ed`  |               775 |           130 |       121 |         33 |             21 |
| Confirmation, `e675148` |             1,795 |           107 |       102 |         62 |             64 |

A larger count of changed results did not imply a larger change in the
exposed set. More clean documents changed classification on confirmation
even though the net difference was smaller. These suites vary layouts
and vocabulary together. The experiment cannot assign a cause to either.
The two engine revisions produced identical development result digests
on all four model backends.

Single-threaded WebAssembly in Node reproduced the full production
worker result digests for every suite we compared. Newmean also matched
native inference on these two suites. That agreement at the output does
not imply identical logits or portability to other model builds.

Use the [renderer results](renderer.csv) for the per-suite hashes,
including `fresh`, `valid`, `widgets-confirm`, `clocks-confirm` and
`terminal-confirm`. The desktop version was Electron 44.12.2 with six
WebAssembly threads. The demo used headless Chromium 153.0.8010.12 with
one. Both processed synthetic inputs sequentially from a fresh worker.
Clearing the desktop window cache between requests on `fresh` at
`e675148` produced the same hashes and metrics as leaving it enabled.

To reproduce, use the [renderer setup](../development.md#test-the-renderer)
with Playwright 1.63.0, the engine and app version in the row, and
`scripts`, `tests/fixtures` and `e2e/renderer-study.ts` from `6053838`.
Build with `npm run desktop:build` and `npm run demo:build` at the root.
For each backend run the following command, changing the run identifier
and suite flag. Omit the flag for `fresh`, use `--validation` for `valid`
and `--forget` for the cache control. Runs that timed out on launch
were discarded and repeated with a new profile.

```sh
unset ELECTRON_RUN_AS_NODE
LESHY_LOAD=unknown LESHY_RUN=worker-desktop-confirm \
  node --import ./scripts/record-timing.ts e2e/renderer-study.ts desktop --confirm
```

## An incorrect address label can be the only coverage for a company

The [service and UI generator](../../scripts/studies/precision.ts) marks
people and companies. It contains no annotated addresses. On its 51,840
development examples, GLiNER X-Small nevertheless returned 38,206 address
predictions. Of those, 3,226 overlapped a mark. A type-based evaluation
would penalize every address prediction. Removing all of them before
resolution cleared only 11 desktop false alarms and newly exposed 1,725
documents.

The distinction mattered even at the bottom of the score range. In
`task 30677 processed by file monitor | action: birch studio`, GLiNER
scored `birch` as an organization at 0.579 and `studio` as an address at
0.2508. Leshy kept both because the stronger neighbor supported the weak
prediction. Raising the minimum retained address score from 0.250 to
0.251 lost the last six letters. At 0.4, the cutoff Leshy uses for an
isolated address, filtering before resolution newly exposed 162 documents
and cleared one alarm. Moving a cutoff earlier changes which evidence
the resolver sees.

We replayed decoded predictions at 11 cutoffs on each of two layout
sets with 51,840 examples each. These WebAssembly counts compare removing
all address guesses with keeping the original predictions at `e675148`.

| Model and set         | Address guesses | Overlapping a mark | Clean alarms cleared | Newly exposed documents | Marked units lost |
| --------------------- | --------------: | -----------------: | -------------------: | ----------------------: | ----------------: |
| GLiNER, development   |          38,206 |              3,226 |                   11 |                   1,725 |            22,689 |
| GLiNER, confirmation  |          28,956 |              2,686 |                    4 |                   1,288 |            16,348 |
| Newmean, development  |           7,066 |              1,631 |                  417 |                     921 |            15,596 |
| Newmean, confirmation |           5,078 |              1,100 |                   57 |                     333 |             5,180 |

The [full sweep](address-cutoff.csv) includes native inference. No cutoff
reduced the number of clean alarms without losing previously covered
text. Newmean also gained nine marked UTF-16 units on development when
all address guesses were removed. The loss column counts losses at their
own offsets, without subtracting gains elsewhere. A newly exposed
document previously had no identifying letters or digits left under the
[audit scorer](../../scripts/climb/score.ts).

These are synthetic layouts with repeated names. The experiment says
nothing about recall on actual addresses or the effect of changing
decoding inside the model. For a precision change, compare the resolved
masks as well as predictions by label. Use the [study setup](precision.md#reproduction)
at `6e52ca6` and substitute the backend and split from the CSV. We verified
the cached confirmation sweeps for both native models with fresh inference.

```sh
LESHY_LOAD=unknown LESHY_RUN=address-cutoff-wasm-explore \
  node --import ./scripts/record-timing.ts scripts/studies/address-cutoff.ts wasm explore
```

## Removing only predictions outside the annotations can expose a name

On a synthetic request, Newmean predicted three spans. The first was
`Will  Turner` (person, 0.987). It labeled the opening parenthesis before
`Orchard  Labs` and the company itself separately as organizations
(0.437 and 0.498). Neither organization score reached Leshy's isolated
cutoff of 0.5.

```text
Task 30123 assigned to Will  Turner (Orchard  Labs).
```

With the parenthesis, the two organization predictions merge and the
strong person prediction is one space away. Without it, the gap becomes
a space and a parenthesis. The resolver then discards the weak isolated
company. The [regression test](../../tests/disjoint.test.ts) reproduces
the effect with rounded scores.

We used the annotations to remove **every decoded prediction disjoint
from all marks**, across labels, before running the resolver. We also
calculated a comparison mask by removing whole disjoint replacements
after resolution. We left merged spans intact. This second calculation
cannot lose coverage by construction and does not regenerate the output.
Both comparisons need the answers in advance.

| WebAssembly model and set | Clean alarms cleared early | Clean alarms cleared late | Cases losing coverage early | Marked units lost early | Newly exposed early |
| ------------------------- | -------------------------: | ------------------------: | --------------------------: | ----------------------: | ------------------: |
| GLiNER, development       |                      2,494 |                     2,564 |                           0 |                       0 |                   0 |
| GLiNER, confirmation      |                      4,662 |                     5,792 |                           0 |                       0 |                   0 |
| Newmean, development      |                      1,789 |                     1,859 |                           4 |                      21 |                   1 |
| Newmean, confirmation     |                      2,628 |                     3,758 |                           3 |                      12 |                   1 |

Each set contains 51,840 documents, including 10,368 clean ones. Removing
all model predictions on clean documents left 70 alarms on development
and 1,130 on confirmation with either model. Rules alone can replace
text. Filtering only the model cannot eliminate those alarms. The seven
Newmean losses were rare. Counting only newly exposed documents would
flag two of those seven regressions. Check coverage at individual offsets when moving a filter
earlier in a pipeline that merges predictions.

The [results](disjoint.csv) use the same cached predictions, corpus and
baseline output hashes as the [precision comparison](precision.csv).
Fresh Newmean inference reproduced the complete confirmation result.
We stopped an optional repeat of GLiNER inference before it finished and
used only the completed cached replay for that comparison. We inspected
development examples and used only aggregate confirmation results.
These two sets share a generation method. The counts do not
estimate rates on pasted logs. To reproduce at `9d6662a`, run the
following for `wasm` and `demo-wasm` with `explore` and `confirm`.

```sh
LESHY_LOAD=unknown LESHY_RUN=disjoint-demo-confirm \
  node --import ./scripts/record-timing.ts scripts/studies/disjoint.ts demo-wasm confirm
```

## Coloring a statement can turn a SQL cast into a sensitive value

In a terminal log, the visible line `SELECT address::text, id FROM directory`
did not change when we added color. The raw input acquired a letter
immediately before `SELECT`. The final `m` of the opening SGR command
removed the word boundary that identified the SQL clause. The field
scanner could then interpret `address` as a key and `:text` as its value.
The visible-text scan recognized the cast, but the engine also retained
the raw detection as a precaution.

We held the visible text fixed and moved the color codes in
[1,056 synthetic examples](../../scripts/studies/terminal-symbols.ts).
Each placement has the same 192 clean controls. The other 864 examples
have a marked value in a call or on the next line. The table counts
clean documents with any replacement at `e675148` and `af15b68`.

| Placement                             | Rules only | Desktop WebAssembly | Demo WebAssembly |
| ------------------------------------- | ---------: | ------------------: | ---------------: |
| No color                              |      0 → 0 |               1 → 1 |            3 → 3 |
| Before the symbol, reset at its start |     24 → 0 |              24 → 1 |           25 → 5 |
| Symbol only                           |     24 → 0 |              24 → 0 |           24 → 0 |
| Whole input                           |    120 → 4 |            140 → 24 |          120 → 7 |

The [terminal pass](../../src/core/detect/terminal.ts) now checks whether
the raw field hit starts on the second colon and ends within recognized
syntax on the visible line. The first attempt treated a numeric argument
to `return Token::varchar(123456);` as a column width. We rejected it.
The [revised check](../../tests/terminal.test.ts) distinguishes casts
from calls and keeps the raw evidence for that argument.

All five backends covered all 3,456 marks at both revisions. The sequence
of SGR commands was unchanged. On sensitive inputs, the desktop still
touched the qualified symbol in 11 cases and the demo in 37, down from
763 and 778. A clean-only metric would miss these edits. The type labels
follow the [earlier qualified-call study](../../scripts/studies/qualified.ts).
For instance, a token labeled `token` and replaced as `secret` counts
as inexact even when fully covered.

These are variants of eight layouts. They do not measure arbitrary
terminal escapes or language syntax. The earlier `highlight` suite
informed the fix. To reproduce the [two comparisons](terminal-symbols.csv),
follow the [paired instructions](precision.md#reproduction) with
`e675148` and `af15b68`. Use `terminal-symbols` and inspect
`before.terminal` and `after.terminal` for the placement breakdown.

## A false alarm in every layout can still be a company name

We tested whether a frequently repeated false alarm was safe to exempt
automatically. For each model we collected the exact text of every
replacement in the 1,536 clean [neighbor controls](../../scripts/studies/neighbors.ts).
A phrase could earn one vote per layout, regardless of how often the
model replaced it in that layout. At each minimum vote count we supplied
the qualifying phrases as `keep` overrides in a synthetic replay. The app
does not learn exceptions from these inputs or from user documents.

Requiring **all 16 layouts** looked safe on the source suite. GLiNER had
seven qualifying phrases. The list cleared 225 of its 668 clean alarms
and lost no coverage in the adjacent examples with sensitive values.
Newmean had one qualifying phrase, `LOAD BALANCER`. The two lists also
lost nothing on the 9,216 [transfer cases](../../scripts/studies/transfer.ts),
where they cleared no alarms.

The [homonym study](../../scripts/studies/homonyms.ts) deliberately
assigns some of the same words to controls and to businesses. Each
cell below shows clean alarms cleared and previously safe documents
newly exposed, in that order. The source suite includes the examples
used to construct the lists.

| WebAssembly model | Minimum layouts | Phrases |  Source | Transfer | Homonyms | Homonyms confirmation |
| ----------------- | --------------: | ------: | ------: | -------: | -------: | --------------------: |
| GLiNER            |               1 |     129 | 663 / 2 |    0 / 0 | 61 / 196 |               27 / 41 |
| GLiNER            |              16 |       7 | 225 / 0 |    0 / 0 |  18 / 19 |               21 / 21 |
| Newmean           |               1 |     101 | 361 / 3 |    2 / 2 | 34 / 150 |                6 / 18 |
| Newmean           |              16 |       1 |  15 / 0 |    0 / 0 |   7 / 21 |                 0 / 0 |

This tests an automatic global exception with the same precedence as
a deliberate manual correction. Its risk depends on how often the same
phrase occurs in an identity field. Repeating the negative observation
across formats supplies no positive evidence about that use. Test an
exception against the same phrase in a different role before adopting it.
The homonym suites are stress tests and cannot estimate this collision
rate in practice. We rejected all five frequency thresholds.

The [80 comparisons](frequent-alarms.csv) include fresh native inference
and matched WebAssembly replays. The dictionary column hashes each sorted
list. No exception lists are written by the study. Run the following at
`6fa1e35` with `wasm`, `demo-wasm`, `desktop` or `demo`. Compare the
baseline hashes with the final [precision results](precision.csv).

```sh
LESHY_LOAD=unknown LESHY_RUN=frequent-alarms-wasm \
  node --import ./scripts/record-timing.ts scripts/studies/frequent-alarms.ts wasm
```

## Joining two excerpts can change coverage across a blank line

We froze the engine at `af15b68`, then assembled [20 diagnostics and
20 sensitive excerpts](../../scripts/studies/bundles.ts). We scanned each
one alone, all ordered pairs of different diagnostics and both orders
of each diagnostic paired with a sensitive excerpt. Each pair has a
blank line between its two parts. This produced 1,220 inputs from 40
source excerpts.

On desktop WebAssembly the final engine replaced text in 67 of 400
clean documents. The demo left all 400 intact. Both changed text on
the clean side of some of the 800 mixed documents. The following
counts compare the same excerpt scanned alone and in a mixed document
with the same engine at `af15b68`.

| WebAssembly model | Controls newly touched | Controls no longer touched | Pairs losing marked text | Marked units lost |
| ----------------- | ---------------------: | -------------------------: | -----------------------: | ----------------: |
| GLiNER            |                      7 |                         17 |                        5 |                51 |
| Newmean           |                      4 |                          0 |                        1 |                 5 |

The rules-only pipeline had no such changes on these pairs, but it
left identifying content visible in 205 of the 820 sensitive inputs.
Stable coverage under concatenation says little about absolute recall.

The [results](bundles.csv) distinguish this comparison from a change of
engine on an identical input. On desktop WebAssembly, updating the engine
from `042fbd5` to `af15b68` reduced clean alarms from 163 to 67 and
exposures from six to five. In the demo the alarms fell from 129 to
zero and exposures stayed at 42. No backend lost any previously covered
marked units when comparing engine revisions.

Use the [paired instructions](precision.md#reproduction) with the runner
from `eb45dbd` and suite `bundles`. Fields containing `joined` compare the
isolated and combined scans within each revision. The other changes
compare revisions. The snippets and their combinations are synthetic
and highly dependent. In particular, five affected pairs need not
represent five distinct people.

## Blank lines sometimes separate evidence from the value it describes

Splitting model inference at a blank line recovered all five desktop
exposures on the [combined excerpts](bundles.csv). It also introduced
17 clean alarms while clearing eight. That test deliberately joined
unrelated excerpts. We added a second set of 184 inputs where the
heading before the blank line specifies what comes next. In particular,
the same 20 phrases each appear under four company headings and four
control headings. Another 24 cases use personal names.

```text
The company listed on the order is

Open Settings
```

```text
Text on the toolbar button

Open Settings
```

The [experiment](../../scripts/studies/paragraphs.ts) changes which
model predictions enter the resolver. Rules always see the full input.
`split` uses paragraph predictions with offsets mapped back to the
source. `union` combines these with the full-input predictions, keeping
the highest score for each identical range, type and detector.
`supported` keeps a full-input prediction only if a paragraph prediction
of the same type overlaps it. This last policy was added after the
first three runs. We repeated all three and verified their hashes.

Each cell shows clean alarms **/** documents with an identifying
exposure. The combined set contains 400 clean and 820 sensitive inputs.
The heading set contains 80 clean and 104 sensitive inputs.

| WebAssembly model and set |   Whole |   Split |   Union | Supported |
| ------------------------- | ------: | ------: | ------: | --------: |
| GLiNER, combined          |  67 / 5 |  76 / 0 |  84 / 0 |   47 / 46 |
| GLiNER, headings          | 22 / 56 | 20 / 62 | 23 / 56 |   22 / 60 |
| Newmean, combined         |  0 / 42 |  0 / 41 |  0 / 41 |    0 / 42 |
| Newmean, headings         |  4 / 76 | 12 / 70 | 13 / 68 |    2 / 79 |

Requiring support cleared 20 GLiNER alarms on combined excerpts but
newly exposed 41 documents, losing 451 marked UTF-16 units. Newmean's
split result on headings hides a different trade-off. Eight previously
unsafe documents recovered and two previously safe ones lost coverage.
The union recovered the eight without those two losses, at a cost of
nine additional clean alarms. We kept whole-input inference in the app.

These two small synthetic sets make opposite assumptions about blank
lines. They illustrate the need to test both situations before changing
windowing. They say little about how users separate excerpts, or about
the computational cost of a second pass. The [full results](paragraphs.csv)
include native comparisons and per-policy hashes. The production workers
verified only the whole-input baseline. The [four worker checks](renderer.csv)
matched the WebAssembly output hashes on both sets. Use the
[renderer setup](#runtime-disagreement-can-be-larger-on-the-second-set-of-layouts)
with the runner at `322b172` and flags `--bundles` and `--paragraphs`.

To repeat the four modes, run the
following at `8d59116` with `wasm`, `demo-wasm`, `desktop` and `demo`.
Each replay caches predictions for identical synthetic strings in memory.

```sh
LESHY_LOAD=unknown LESHY_RUN=paragraphs-wasm \
  node --import ./scripts/record-timing.ts scripts/studies/paragraphs.ts wasm
```

## A split annotation can turn a single letter into a whole-value alarm

We moved the start of a red terminal color through every UTF-16 position
of each of the 1,056 plain [symbol cases](../../scripts/studies/terminal-symbols.ts)
and placed the reset at the end. On these 71,248 rules-only inputs, the
change from `e675148` to `af15b68` reduced false alarms from 3,024 to 588
on 11,296 clean variants. Inserting the command between the first two
colons alone accounted for 144 → 34 alarms on 192 clean variants.
Both engines covered all 582,768 original marked text units. The SGR
command sequence survived every scan.

Yet the [audit scorer](../../scripts/climb/score.ts) reported 1,876
unsafe documents at both revisions. All came from the 7,488 variants
where the color started inside a sensitive value. The generator splits
the annotation there so coverage excludes the command. The scorer
also checks whether a covered value occurs anywhere in the output.
For instance, coloring `lma Novak` in `Alma Novak` makes `A` an annotation
of its own. The `A` in the neighboring SQL keyword `AS` triggers the check.

In 1,274 of those 1,876 documents, the longest matching fragment was
one UTF-16 unit. In 156, all matching fragments disappeared when we
removed the SGR commands from the output. None of the 7,488 outputs
contained the complete reassembled original value after stripping styles.
This does not rule out identifying partial text. The extra check explains
why the whole-value count alone cannot establish that an entire identity
survived. We retained the original audit as well as the new measurement.

Reproduce the [aggregate result](terminal-suffixes.json) using the
[paired runner](precision.md#reproduction) with `rules terminal-suffixes`
and engine archives `e675148` and `af15b68`. Compare `uncovered`,
`unsafeDocuments`, `terminal` and `splitValues`. This is a placement
stress test with a single SGR command pair and repeated synthetic values.

## A support reply can corroborate an event just as easily as a speaker

A support transcript can include automatic events followed by human
replies. We tested the consequence of extending the existing short-clock
speaker rule to machine timestamps, including dates, fractional seconds
and UTC offsets. On the [timeline development set](../../scripts/studies/timeline.ts),
both candidate rules recovered every missed speaker. Only one of them
increased false alarms.

| Pipeline                  | Unsafe documents before either change | Clean alarms before | After extending the chat rule | After requiring a known name |
| ------------------------- | ------------------------------------: | ------------------: | ----------------------------: | ---------------------------: |
| Rules                     |                                   672 |                 267 |                           610 |                          267 |
| Native GLiNER X-Small     |                                    62 |                 627 |                           871 |                          627 |
| WebAssembly Newmean Small |                                   408 |                 518 |                           789 |                          518 |

Every additional alarm under the broader rule occurred in the condition
with a following `Support: checking` line. The line let an unfamiliar
heading such as `Backup started` qualify as a name. Removing the reply
left exactly the same timestamp, heading and detail. The [speaker
detector](../../src/core/detect/detectors/speaker.ts) uses the next role
as corroboration for unfamiliar names, so broadening the timestamp
pattern also broadened the reach of that exception.

These were development trials with 1,512 clean documents and 2,520
sensitive ones. We deliberately chose recognizable given names. The
result does not imply a name dictionary is sufficient for real users.
The [readings study](../../scripts/studies/readings.ts) deliberately
assigns everyday words to display names. The final implementation also
uses first-person language and greetings addressed to the speaker.

To reproduce the two intermediate implementations, use the
[paired runner](timestamped-logs.md#reproduction) on `timeline` with
`rules`, `desktop` and `demo-wasm`. Start both candidates from `fc064ba`
and copy the clock patterns from `src/core/detect/logTime.ts` at
`f99e0ba`. For the broad version, prepend
`${LOG_TIME}(?:${LOG_LEVEL.source})?|` inside the optional clock capture
in `FULL_TURN`, retaining the original clock as the second alternative.
For the narrower version, leave `FULL_TURN` alone. In `statedPerson`
add the `LOG_SPEAKER` matches from `f99e0ba` with the `isKnownPerson`
filter, omitting the negative lookahead for short clocks. Keep the
original short-clock detector in both versions. Neither trial includes
the later event vocabulary. Use the same input IDs to count new alarms
by presence of the reply.

A separate failed attempt changed the identifier splitter so uppercase
letters absorbed combining marks. On the same development set it covered
980 additional marked UTF-16 units with native GLiNER, but also masked
65 extra unmarked units. Some partial predictions of program text grew
to cover the ends of words. Matching complete names from company fields
at `fc064ba` recovered the same 980 units with no new unmarked coverage.
Compare `bd88733` with `fc064ba`, then with a copy of `bd88733` where the
leading `\p{Lu}+` in `PART` in `variants.ts` becomes `(?:\p{Lu}\p{M}*)+`.
Check `gained` and `visibleDamaged` as well as clean document counts.

## The same log line can be a measurement or a trading name

Consider `11:16 Max Power: 3.5 kW` in a paste that also contains
`company="Max Power LLC"`. The heading might be a meter label. It could
also identify the business reporting a value. Even a matching unit and
a company field together do not resolve which interpretation is correct.

After freezing `598658a`, we tested 16 event and measurement headings
with three clock formats, two capitalizations, both field orders and
two distances. The [generator](../../scripts/studies/collisions.ts)
rotates the company fields by eight positions to keep the distributions
of headings and businesses fixed. We then put the matching field back.
Finally, we scored the matching inputs again, marking the heading as a
sensitive alias. The prediction and output digests match across the two
interpretations. The corpus digest differs because it includes
annotations and case IDs.

| Pipeline                   | Labels touched, rotated | Labels touched, matching | Unsafe if a trading name |
| -------------------------- | ----------------------: | -----------------------: | -----------------------: |
| Rules                      |                  88 → 0 |                352 → 384 |                   32 → 0 |
| WebAssembly GLiNER X-Small |                  97 → 0 |                352 → 384 |                   32 → 0 |
| WebAssembly Newmean Small  |                 116 → 0 |                361 → 384 |                   32 → 0 |

Each column has 384 cases. For the first two columns, `mixed` counts
headings touched by any replacement. For the last column,
`unsafeDocuments` counts cases with exposed identifying text. Every
explicit company field was covered in both engines. Changing the
interpretation changes the cost of masking the same characters.
The engine favors redaction when a declared business corroborates a
heading. This helps if the heading names the sender and costs readability
if it is an unrelated measurement.

These are deliberately constructed collisions. They say nothing about
how often companies and readings share names. A useful follow-up would
supply an independently labeled sender field or event category and
measure whether it resolves the ambiguity. Reproduce the [nine rows](log-collisions.csv)
using the [paired commands](timestamped-logs.md#reproduction) with
`rules`, `wasm` and `demo-wasm`. Check the prediction and result digests for the two
matching-input rows before comparing their scores.

## An unrelated name removed every remaining false alarm on a service record

In a [service and command study](service-pairs.md), we held the first
record fixed and appended a field on the next line. The final desktop
pipeline at `1a00b6f` (GLiNER X-Small, single-threaded WebAssembly)
changed 20 of the 180 clean confirmation records. We counted a change
only if a replacement touched the original record. Redacting the appended
name did not count.

| Appended text                        | Records changed | Original alarms cleared | New alarms |
| ------------------------------------ | --------------: | ----------------------: | ---------: |
| Nothing                              |              20 |                       0 |          0 |
| Newline only                         |              20 |                       0 |          0 |
| Newline and `retry=3`                |              12 |                       8 |          0 |
| Newline and an unrelated `full_name` |               0 |                      20 |          0 |

We [swapped the decoded predictions](../../scripts/studies/service-context.ts)
for the common prefix between the short record and the version with a
person's name. Each resolver run kept its own document. The longer
document kept its suffix predictions. No predicted span crossed the join.
In **all 20** differing pairs, the false alarm moved with the predictions
in both directions. The original prediction list for the prefix brought
the alarm back even with the name present. The longer input's list
removed the alarm even after the name was gone.

This localizes those changes to the effect of context on model predictions.
It does not tell us which tokens mattered. The [suffix controls](service-suffix.json)
show that a person is unnecessary for eight of the changes. Field name,
value, length and token count still vary together. Neither the demo nor
the desktop development split had a remaining clean alarm on these
examples. The [swap results](service-swap.csv) cover ten triples of
synthetic values per split, three spellings and six layouts. The 20 changes
are correlated. We chose the diagnostic after seeing the aggregate result,
then left the engine fixed.

A benchmark built solely from messages that contain another identity can
therefore miss false positives on the corresponding clean text. Test
both versions. To challenge the explanation, vary the key and value
independently, match token counts, and repeat with different messages and
models. Using invented context during redaction would need its own recall
study.

Use the [local setup](service-pairs.md#reproduction) and the scripts at
`4399180` for the two commands below. For other rows of the swap CSV, change the backend, split
and run ID. The swap digest covers the four decisions and both prediction
lists for each eligible pair.

```sh
LESHY_LOAD=unknown LESHY_RUN=service-swap-check \
  node --import ./scripts/record-timing.ts scripts/studies/service-context.ts wasm confirm
LESHY_LOAD=unknown LESHY_RUN=service-suffix-check \
  node --import ./scripts/record-timing.ts scripts/studies/service-suffix.ts wasm confirm
```

## A service exception passed the paired cases and exposed a speaker

We tried recognizing a larger set of process names in all existing
service positions. On the [development set](../../scripts/studies/precision.ts)
that version, together with the paired command rule, cleared 2,292 desktop
false alarms without losing coverage of a marked offset. The independent
[speaker regression test](../../tests/semantic-noise.test.ts) supplied this
counterexample with both names tagged as people.

```text
[09:49] Ellie Hunter: checking
[09:51] Job Worker: thanks
```

The trial left `Job Worker` visible. To reproduce the mechanism at
`1a00b6f`, temporarily allow `job` as a first word in `PROCESS` in
[operational.ts](../../src/core/detect/operational.ts) and run
`npx vp test run tests/semantic-noise.test.ts -t "job title for a surname"`.
The two words describe a process and can also form a person's name.
The generators used different vocabularies for the jobs and people in
that role, so preserving coverage on the generated cases did not settle
this ambiguity. We rejected that expansion. The accepted version requires
a second value consistent with an action before using the extra vocabulary
to ignore a service in a pair. This can still be wrong for a person
working on a real command.

The opposite shortcut also failed. Treating every recognized caption
as a company in buyer, seller or vendor fields changed `User Group`
in the [commercial party test](../../tests/context.test.ts) and
`vendor="Connection reset"` in the [business study](../../scripts/studies/business.ts).
To repeat the check, let `isTradingLabel` accept `isCaption` in those
three fields, run the commercial party test and compare the `business`
suite with rules only. The accepted version uses narrower keys and
phrase classes. Keep examples of both readings when adding vocabulary.

## A technical phrase can give away a replaced surname

At `a9b0420`, pass these two lines to [scrub](../../src/core/engine.ts)
with `{ config: resolveConfig() }` and no model.

```text
On branch main
full_name="Nina Branch"
```

With the default test salt, Leshy repeated the fake surname in the Git message.

```text
On kuhn main
full_name="Muriel Kuhn"
```

With only `Nina Branch` marked as a person, the
[scorer](../../scripts/climb/score.ts) reported exact coverage, zero
unsafe documents and six excess units. A reader who recognizes Git's
`On branch` message can infer a candidate surname from the repeated
replacement. The extra masking can therefore affect privacy as well as
readability. No leftover prompted review.

With `resolveConfig({ salt: "control-2" })` and then `"control-3"`, the
shared words were `Stark` and `Kiehn`. Substituting `Nina Norris` left
`On branch main` intact with all three salts. This rules-only example
demonstrates a clue. It does not measure how often a reader can correctly
infer a name. Unrelated fakes can share a word by chance.

Test recovery using independently generated program output, with and
without a surname matching a predictable word. Count correct and incorrect
inferences. Also check that genuine aliases retain consistent replacements.
For example, the first [collision case](../../scripts/studies/collisions.ts)
renders `Max Power LLC` and the timestamped heading `Max Power` with unrelated
replacements under the default test salt. That breaks the link under the
`alias` reading. Under the `shared` reading, the same heading is a measurement
and should remain intact. Score the two readings separately.

## The location of an unnecessary replacement can give away a surname

A reader who knows a program message can compare it with a redacted
version. If just one distinct word changed, guess that word as the
surname. This strategy ignores the spelling of the fake surname. A second
strategy guesses changed words whose output matches the last token of
the exported name. Both [observers](../../scripts/studies/program-score.ts)
lowercase letter sequences and abstain if token counts differ or the
export lacks a two-part name field. Neither sees internal spans or a salt.

We captured [24 messages](../../scripts/studies/program-output.json)
from Git 2.56.1 (English status, diff and log in a disposable synthetic
repository) and Node 24.18.0 (18 exceptions). For every distinct ASCII
word of at least four letters per message, we used that word as a surname
in a separate synthetic field, once before and once after. We repeated
each case with an unrelated surname and with a genuine surname reference
instead of the message. The 972 rows contain 570 distinct inputs.
Some invented surnames are implausible. The reader knows the complete
original message, including any variable arguments. This is a stress test
of a disclosure mechanism, with no estimate of real-world prevalence.

With the engine at `a78653c`, every name field in the 324 collision cases
had exact coverage. Yet the first strategy recovered the surname in 236
cases with rules alone, 192 with desktop WebAssembly and 229 with demo
WebAssembly. The second recovered 236, 194 and 234 respectively. Changing
the salt gave 238, 192 and 231 for the first strategy. Merely changing
the spelling of a propagated fake would leave its position observable.
The first strategy also made seven incorrect guesses on unrelated demo
rows with the default salt. Those rows reuse messages. Count neither salts
nor row variants as independent samples.

See the [results](program-output.csv). Each group counts documents except
`incorrect`, which counts distinct wrong words per output, summed across
rows. `changedOnly` and `wrongChange` score the first strategy. `linked`
counts outputs with any second-strategy guess and `correct` counts those
with the surname among the guesses. On genuine repeats, `consistent`
checks whether the reply retains the wording with the exported surname.
Coverage and consistency are separate. A multiword fake or altered
surrounding text can also fail that strict check.

For reproduction, use the [local setup](shipping.md#reproduction) and
run the following with `rules`, `wasm` and `demo-wasm`, changing the run ID.
We reused predictions only for byte-identical inputs. The CLI recomputes
each row. Compare corpus, prediction and output digests against the CSV.

```sh
LESHY_LOAD=unknown LESHY_RUN=program-words-check \
  node --import ./scripts/record-timing.ts scripts/studies/program-score.ts wasm
```

## Literal survival and loss of name coverage can disagree

The [diagnostic matcher](../../src/core/detect/diagnosticText.ts) limits
propagation of isolated name parts in fixed English Git and JavaScript
messages. It leaves branch names and property arguments eligible. Direct
detections, combinations of name parts and manual corrections still apply.
Salt derivation and the generator are unchanged. Some words formerly
replaced as names now remain visible.

In the [program study](program-output.csv), compare `baseline` at
`bee8a96` with `syntax` in the commit introducing the matcher. With the
default test salt, successful surname guesses from the fake surname fell
from 194 to 110 on desktop WebAssembly and from 234 to 137 on demo
WebAssembly, out of 324 deliberate collisions per backend. The position-only
strategy went from 192 to 108 and 229 to 109. On the demo it made two
wrong guesses instead of one. No annotated unit lost coverage. We selected
these patterns after seeing the examples. They cover specific messages
and do not establish protection for arbitrary software or locales.

In a [second study](program-values.csv), we deliberately put a name in
a variable position. We crossed eight contexts, 24 names, three spellings,
two orders and two gaps for 2,304 cases. The desktop WebAssembly pipeline
changed 81 outputs and the demo 92. Neither pipeline uncovered any
previously masked annotated position. Yet each reported **32 more unsafe
documents** under the existing whole-output check.

For example, the variable in `On branch branch` refers to Nina Branch.
The old rules produced `On kuhn kuhn`. The new ones produce
`On branch kuhn`. Both mask the variable. The second contains the exact
lowercase string from the annotation in the invariant prefix. A literal
search cannot tell which occurrence survived. Conversely, changing the
prefix in the first version lets a reader infer the original variable
from the repeated fake.

The [fixture test](../../tests/program-values.test.ts) identifies 36 cases
with an exact match in the fixed text, including four with `null`.
For each backend we rechecked these cases. On all 32 newly flagged rows,
every marked offset was covered. Filtering the old replacements to exclude
ones contained in fixed text yielded exactly the new source ranges and
replacement strings. We retained the original scorer and report both
outcomes. Neither metric alone measures what the recipient can infer.
Existing uncovered positions remain, including some everyday surnames.

Reproduce with the [paired runner](service-pairs.md#reproduction), using
the two revisions above and suites `program` and `program-values`. Use the
[program observer](../../scripts/studies/program-score.ts) at each revision
for the two-salt comparison. The [regression examples](../../tests/diagnostic-text.test.ts)
also check the branch value, quoted properties and manual overrides.

## Correcting one technical prediction can expose a name on another line

A model can mistake a button label for a person and thereby protect an
otherwise missed name. For example, on the demo WebAssembly backend the
only decoded prediction in this synthetic input was a person at offsets
`[56, 68)` on the second line, with score 0.8001.

```text
handoff pending (GracePeriod)
AssertionError: expected "Grace Period" to be disabled
```

With the default test salt the first occurrence became `BradleyChamplin`
and the second became `Bradley Champlin`. Removing just the second-line
prediction left both strings unchanged from the input. Restoring that
prediction reproduced the original output digest. The [regression test](../../tests/remote-study.test.ts)
uses a rounded score. Neither input text nor any other prediction changed.

### Where we did and did not find this

First we [screened 13 existing development suites](remote-screen.csv)
with 114,214 rows per backend. We required an explicit technical control,
a newline separating it from every marked value and no prediction
crossing its boundary. We deleted each contained prediction separately,
including ones with no effect. Desktop WebAssembly had 20,835 eligible
deletions on 17,737 rows. Of those, 3,105 changed the result. Demo
WebAssembly had 6,362 on 5,688 rows, with 1,616 changes. **Neither lost
any annotated coverage.** We checked the corpus and prediction hashes
against the earlier service comparison. Suites with no eligible predictions
supply no evidence about this question.

We then [constructed collisions](../../scripts/studies/remote-cases.ts).
A second line refers to a person by the label itself, the two words
joined together, the last word alone or a different label from the list.
We crossed 24 labels, five technical contexts, four reference contexts,
two orders and two gaps. Each relation contributes 1,920 documents.
The [full results](remote-deletions.csv) include crossing exclusions,
gains and the number of affected documents. The table counts individual
deletions. One input can have several. A loss uncovers at least one
previously covered UTF-16 unit in the marked reference.

| Backend | Relation  | Losses / deletions | Fully covered to fully exposed | Labels with losses / 24 |
| ------- | --------- | -----------------: | -----------------------------: | ----------------------: |
| Desktop | Exact     |        233 / 1,806 |                            226 |                      19 |
| Desktop | Joined    |        393 / 1,782 |                            393 |                      21 |
| Desktop | Last word |         30 / 2,097 |                             30 |                       6 |
| Desktop | Rotated   |          0 / 1,927 |                              0 |                       0 |
| Demo    | Exact     |          237 / 584 |                            161 |                      16 |
| Demo    | Joined    |          348 / 639 |                            347 |                      15 |
| Demo    | Last word |          209 / 685 |                            205 |                      12 |
| Demo    | Rotated   |            0 / 628 |                              0 |                       0 |

All losses also restored at least one unit of the technical line.
The scorer restored the deleted prediction at its original index and
verified the result digest on every loss. With only exact repeats enabled,
all joined-name losses disappeared. Exact-label losses remained at 233
and 237. With all repeat propagation disabled, deletions caused **zero**
offset losses in every group. Disabling repeats can leave names exposed
in both conditions. This intervention isolates the mechanism and would
be a poor general fix. Even with propagation disabled, 713 exact-label
deletions on desktop raised a new literal warning. The label itself now
contained the marked string, illustrating the [difference between a
literal match and an offset loss](#literal-survival-and-loss-of-name-coverage-can-disagree).

These are generator-assigned readings. Some labels are implausible names,
and knowing the technical wording can already reveal the association.
This tests a dependency in the resolver. It does not show that an observer
learned a previously unknowable fact, that the label is independently
adjudicated benign, or that removing an unrelated prediction causes the
same problem. The rotated inputs change the model context too. Only the
within-input deletion and restoration hold everything else fixed.

### Reproducing the deletion study

Use the engine at `6dd2b87` and the scripts in the commit adding this
section. With [local weights](shipping.md), run the [screen](../../scripts/studies/remote-screen.ts)
as `node scripts/studies/remote-screen.ts wasm explore`. Substitute the
backend and suite columns of the screen CSV for the other rows. Run
`node scripts/studies/remote-score.ts wasm` and repeat with `demo-wasm`.
For the two ablations, use separate source copies and change only the
final return in [findRepeats](../../src/core/detect/resolve.ts) to
`return outside(keptRanges, repeats);` for `exact` or `return [];` for
`off`. Rerun the same commands and verify that corpus and prediction
digests still match. The output digest covers eligible baseline and
deletion results in order. The witness digest covers loss IDs and
prediction indices. No timing claims follow from these shared runs.

## A service precision gain required familiar words on both sides and familiar syntax

The [crossed comparison](service-cross.md) held two factors fixed while
changing the service, command or layout. In the familiar cell, desktop
WebAssembly cleared 127 of 147 clean alarms and the demo cleared 85 of 85. In each of the other seven cells, both pipelines cleared **zero**.
Even changing just the layout left 159 desktop alarms and 80 demo alarms.
Grouping three styles of each input together did not change the result.

The alternative levels were deliberately outside the old matcher.
The test isolates a dependency in these two revisions. It cannot
estimate the probability of encountering an unsupported combination.
The original [confirmation numbers](service-pairs.md#two-confirmation-sets)
remain reproducible. The specific precision improvement they measure
did not extend to these alternatives. Report vocabulary and layout
overlap separately when evaluating a rule with several preconditions.
The [protocol and results](service-cross.md) give the frozen revisions,
all denominators, limitations and reproduction steps.

## Reversing a name can reveal a hidden weakness in a precision check

With `full_name="Miles Jenkins"`, a first-name rule leaves the build
service in `Thanks, Jenkins! Build passed.` alone. Reverse only the
declaration to `Jenkins Miles` and the same rule links the service to
the person. This is a useful stress test for a detector that treats
the leftmost word as a given name.

The [fixture](../../scripts/studies/direct-reference.ts) combines a
two-word person field with dialogue or technical text. Each main set
crosses 24 names, two components, 16 layouts, three gaps, two orders
and a matching or unrelated declaration. Within the 9,216 rows, 2,304
pair a matching name with a human reference. Both sets were visible
when designing the rule. The second uses different names and dialogue
and shares the technical layouts. It is a transfer check within one
generator. The [paired results](direct-reference.csv) include both
the matched subset and full-set metrics.

A broad trial linked common words after cues such as `waiting for` and
`assigned to`. With rules alone it resolved all 1,260 unsafe matched
development rows and caused no additional damage on the ordinary
technical controls. On 48 deliberately ambiguous phrases with six
placements each it newly masked technical text in **252 of 288** rows.
A narrower trial restricted to the first component changed zero such
controls. Reversing the declarations revealed new damage in 54 rows
with rules, 30 on desktop WebAssembly and 48 on demo WebAssembly.
These exploratory trials informed the final rule. The checked-in CSV
compares only the baseline and final rule.

The [accepted change](../../src/core/detect/variants.ts) requires a person
identified by a field, a capitalized first word recognized as a given
name, and a conversational cue with compatible following text. It
targets words that are ordinarily too ambiguous to propagate. A shared
first name gets an independent replacement when two different declared
people could supply it. The generator and salt derivation are unchanged.
Some earlier literal words now receive replacements.

| Backend             | Unsafe matched development rows | Unsafe matched transfer rows |
| ------------------- | ------------------------------: | ---------------------------: |
| Rules               |                     1,260 → 900 |                  1,008 → 828 |
| Desktop WebAssembly |                       182 → 182 |                    169 → 169 |
| Demo WebAssembly    |                       625 → 534 |                    581 → 529 |

On the demo, 84 fewer mentions were entirely missed on development and
52 fewer on transfer. No marked offset lost coverage and no extra
unmarked text changed on either set. Both orders of the ambiguity
controls had identical output digests before and after the final change.
Existing false alarms remain. The desktop model already covered the
references this rule recovered and changed no output on these inputs.
The result supports a narrow fallback for the demo and rules. It does
not settle whether a person or a machine was addressed in a new message.

Use the [paired runner](service-pairs.md#reproduction) with `66e7528`
and the commit adding this section, and suites `direct`,
`direct-transfer`, `direct-distractors` and `direct-swapped`.
For the matched columns count unsafe cases with `format === "person"`
and IDs ending in `/0`. The [unit tests](../../tests/addressed-names.test.ts)
check the two-person case and distinguish an addressed name from
a month, a button, a verb and code.

## Repairing character boundaries too early can expose a name

A model can predict the consonant in `தா` and leave the vowel mark behind.
A replacement then attaches the mark to the fake. Expanding every raw
prediction to the surrounding grapheme seems safe because no prediction
shrinks. It can still remove coverage. In `[11:05] கவிதா: ready.` expansion
puts the end of the prediction next to the colon. The resolver can now
reject the prediction as a field key. The [regression test](../../tests/letter-clusters.test.ts)
injects the partial span directly.

The [fixture](../../scripts/studies/script-references.ts) puts a two-part
person field before or after a short message. Either component occurs
in dialogue or as technical text. Each split has four invented names
per writing system, twelve systems, six dialogue layouts, four technical
layouts, two distances and both orders. Add a decomposed mention only
when its encoding differs. This gives 4,920 development and 4,880 transfer
rows. Transfer uses other names and dialogue, with the same technical
templates. Both generators were visible. These rows repeat the same
names in English contexts and do not estimate recall in twelve languages.

Moving expansion through the resolver produced different development
failures with the same predictions.

- Expanding before semantic filtering lost 56 marked UTF-16 units on
  desktop WebAssembly and one on demo WebAssembly. Sixteen desktop rows
  became unsafe.
- Expanding after that filter but before overlap resolution lost no marked
  units. It newly touched technical controls in nine demo rows. For example,
  a detached Bengali vowel mark in `const x = ঘোষ.run();` would normally
  be discarded because it contains no letter or number. Expansion promoted
  the mark to a letter.
- Waiting until after repeats had filled gaps left split characters in
  60 desktop rows and one demo row. Some fragments already had neighbors
  inside the same character.

The [repair](../../src/core/detect/letterClusters.ts) uses the original
accepted spans to infer repeats, then completes letter clusters before
filling the gaps. A higher-priority span or a protected range can block
expansion. This keeps the original letter as evidence without letting the
completed spelling propagate to other places. The generator is unchanged.
An expanded source value can produce a different pseudonym.

| WebAssembly backend | Set         | Rows splitting a grapheme | Completely covered references | Extra unmarked UTF-16 units |
| ------------------- | ----------- | ------------------------: | ----------------------------: | --------------------------: |
| Desktop             | Development |                   346 → 0 |                 2,060 → 2,264 |                          86 |
| Desktop             | Transfer    |                  329 → 13 |                 2,125 → 2,246 |                          57 |
| Demo                | Development |                    75 → 0 |                 2,290 → 2,310 |                          40 |
| Demo                | Transfer    |                  127 → 20 |                 2,082 → 2,101 |                          60 |

See [paired counts](script-boundaries.csv) and [groups by script and
encoding](script-boundary-groups.csv). There are 2,952 references in
development and 2,928 in transfer. Rules alone did not change and still
split graphemes in 40 transfer rows. The repair only applies to semantic
predictions. No marked offset lost coverage and no previously untouched
control grapheme was masked. The additional units count real changes to
technical text within an already partly replaced character.

The general [climb scorer](../evaluation/climbing.md) rejects the desktop
development result. It counts combining marks as non-identifying and
ranks excess units ahead of exact boundaries. Desktop development
therefore gained 204 marked units without reducing the 688 unsafe
documents. We kept the repair as a character integrity fix on the
paired evidence above. The scorer and the acceptance rules for automated
search are unchanged. Compare both code units and graphemes when assessing
a similar trade-off. Splits are sensitive to the segmentation implementation.

Run the [paired comparison](service-pairs.md#reproduction) using `632c6f1`
and the commit adding this section with `scripts` and `scripts-transfer`.
Use `rules`, `wasm` and `demo-wasm`. The [character scorer](../../scripts/studies/script-score.ts)
counts a split if either edge of any replacement lies inside a grapheme
in the source. It uses the pinned Node runtime's `Intl.Segmenter`.

As a regression check, filter the [previous 55 suites](service-pairs.csv)
to rows matching `/[\p{M}\p{Lo}\u{10000}-\u{10ffff}]/u` (22,591 of 386,633).
Of these, 1,186 desktop WebAssembly outputs changed and seven demo
WebAssembly outputs changed. The native counts were 1,189 and seven.
Every changed output repaired a split. Scoring the entire input as a
control for grapheme comparisons found no newly touched characters.
Desktop WebAssembly still replaced 437 more unmarked UTF-16 units.

## Correcting an identity key can make apparent agreement worse

A short reference and a full name can share a fake for the wrong
reason. The [previous token filter](../../src/core/generate/derive.ts)
required two letters per word and excluded combining marks. With the
same salt, separate documents declaring `민수 박` and `민수 김` both
produced `billie bode`. Their keys contained only `민수`. Distinct people
in the same document can be harder to diagnose because the collision
check can retry the second replacement. Test the documents separately.

The converse occurs when both words are excluded. For `माया सिंह` the
full replacement used both words, while a linked reference to `माया`
fell back to a key containing only the mention. A resolver can assign
the right owner yet produce a different fake.

In a development trial on the [same script fixture](#repairing-character-boundaries-too-early-can-expose-a-name),
we first matched complete components in direct conversation. Preserving
both components in the generator then raised rules-only agreement from
1,696 to 2,152 among 2,172 comparable references. On demo WebAssembly
it **fell** from 566 to 506 among 2,418 comparable references. The number
of fully covered references did not change. One example was
`ประภา สมบูรณ์` and `Thanks, ประภา!`. The full replacement changed from
`wm weber` to `freda ebert`. The model already detected the entire
mention, so there was no gap for the resolver to fill. The independent
replacement stayed `wm`. Before the key correction both values happened
to use the same incomplete identity.

The [resolver](../../src/core/detect/variants.ts) now carries the link
through an exact semantic person match when one declaration supplies
the component in direct conversation. It also covers missing components
in these contexts. The declaration must identify a person and contain
two uncased words. Either word can match in NFC without accent folding.
The rule does not choose between competing owners. See [mapping
compatibility](../adr/0002-consistency-derivation.md#two-part-names-in-uncased-scripts)
and [regression cases](../../tests/uncased.test.ts).

| Backend             | Set         | Complete references | Matching word / comparable before | Matching word / comparable after |
| ------------------- | ----------- | ------------------: | --------------------------------: | -------------------------------: |
| Rules               | Development |       1,464 → 2,172 |                     1,456 / 1,464 |                    2,152 / 2,172 |
| Rules               | Transfer    |       1,464 → 2,160 |                     1,460 / 1,464 |                    2,156 / 2,160 |
| Desktop WebAssembly | Development |       2,264 → 2,474 |                       389 / 2,082 |                      980 / 2,289 |
| Desktop WebAssembly | Transfer    |       2,246 → 2,467 |                       390 / 1,991 |                    1,042 / 2,202 |
| Demo WebAssembly    | Development |       2,310 → 2,507 |                       525 / 2,262 |                    1,156 / 2,418 |
| Demo WebAssembly    | Transfer    |       2,101 → 2,415 |                       652 / 1,618 |                    1,253 / 1,885 |

The [paired counts](script-references.csv) compare the integrated rule to
`b86cb96`. No marked units lost coverage and no extra unmarked units
changed on these sets. Agreement requires an exact replacement for
both ranges and a two-word fake for the declaration, then compares the
corresponding word ignoring case. Comparability itself changes, so these
are counts on different subsets. An identical spelling is an observable
property of the export. It does not prove that the correct person owns
the reference. Collisions and retries can still break links. Existing
technical false alarms remain common. The layouts do not include a
technical label in direct conversation or establish which ticket owns
a mention.

For [results by script and encoding](script-groups.csv), use the same
[paired runner](service-pairs.md#reproduction), suites and backends as
the character-boundary study, with `b86cb96` and the commit adding this
section. The two intermediate trials were exploratory. The archived
comparison covers the integrated change.

## Zero owner switches can coexist with almost no correct links

In [paired record reversals](ticket-scope.md#local-attribution-results)
the initial desktop pipeline never switched a direct reference between
the two possible owners when the records changed order. Yet only five
of 960 outputs showed the local owner's fake word. In 946 outputs the
replacement matched neither person. A prediction covered the word
before the repeat rule could supply the link. Coverage alone missed
this difference. Correcting attribution recovered 341 local matches
on the same desktop cases without moving any replacement boundary.

Compare absolute agreement alongside order sensitivity. Check both
under a second salt, and test that the same rule does not attach a
technical label to a person. The study deliberately assigns ownership
within the record. [Reversing that assumption](ticket-scope.md#local-attribution-results)
changes the cost of the same decision. See the [paired counts](record-owners.csv)
and [reproduction steps](ticket-scope.md#reproduce-the-owner-comparison).

## A matching surname can remove a previously covered reference

Changing only a distant declaration from a different name to the
matching name improved whole-reference coverage on desktop WebAssembly
from 3,053 to 3,064 out of 3,072. The [paired analysis](ticket-scope.md#a-matching-declaration-can-reduce-coverage)
found 18 gains and seven complete losses. Six losses retained full
coverage at the model stage. In all six the earlier person prediction
became an organization prediction. These examples involve three
surnames, two message templates and one engine version. The observation
does not establish that the label alone caused the loss.

Separating the two excerpts **after** inference still allowed the remote
name to affect the target. For technical text on desktop, 253 masks
changed on the original whole-document comparison and 464 changed with
resolution split. The model still read both excerpts. An evaluation of
record boundaries needs separate controls for model context and resolver
context. A split that cleared 343 additional technical targets also
uncovered 526 ambiguous ones, all of which would be whole misses under
a personal reading. We kept whole-document resolution.

Reproduce with the [ticket comparison](ticket-scope.md#reproduce-the-ticket-comparison)
and inspect [both directions of change](ticket-scope.csv). The [paired substitutions](ticket-scope.md#which-prediction-changes-explain-the-losses)
showed an asymmetry. In four desktop pairs, changing either label or
score alone repaired the miss, but changing both was needed to recreate
it on the other input. The demo lacked an overlapping prediction in
32 of 36 losses. These are interventions on already decoded predictions.
Repeat on new authored language before drawing conclusions about other
conversations.

## The resolver can amplify variation hidden by a stable model mask

In the [eleven-model suffix study](matched-context.md), every target
kept its original text, position and tokenized input length across
32 contexts. The first context reproduced exactly on every repeat.
GLiNER X-Small changed the decoded mask on 97 of 1,536 targets.
The resolved mask changed on 120, only 29 of them shared with the
first set. Exchanging only the prefix scores reproduced every final
mask in 50 cases with fixed prefix span geometry. The label
`Browse Catalog` crossed a resolver threshold even while its model
span stayed fixed. Ten other pipelines had fewer varying targets
after resolution, although some also introduced new changes.

[Reproduce both stages](matched-context.md#reproduction) and count
changes in both directions. The matched words still vary in content
and token identity. The comparison does not locate a cause inside
the model. It uses native benchmark adapters and a fixed resolver.
Test whether the affected targets recur under shipping inference.

## An error ranking can exclude nearly every error

Under the first suffix, the `privacy` adapter had a confidence AUC of
0.924 and a cross-context agreement AUC of 0.942 among model hits.
Only **two of 445 incorrect masks** had a hit. Ranking the errors
that carry scores excluded the other 443. On GLiNER X-Small the
corresponding fraction was 352 of 353. These rankings address very
different subsets even on identical documents.

The [reference rotation](matched-context.md#error-ranking-depends-on-which-predictions-are-eligible)
also changed which ranking looked better. For Newmean Small,
agreement beat confidence in three of 32 raw comparisons with all
roles and all 32 with technical labels excluded. Use a fixed review
budget and count every unflagged identity, including those with no
model prediction. A follow-up should identify candidate regions without
seeing their gold positions. The current result uses synthetic targets
and a known comparison region, so it cannot establish review utility.

## Technical controls need to exercise the proposed rule

A proposed surname rule recovered all remaining matching dialogue
references in the [ticket fixture](ticket-scope.md), including 466
on the demo. No button or service control changed. None of those
layouts put a name after a speaking verb. When the [new controls](ticket-scope.md#the-original-controls-missed-the-cost-of-the-new-rule)
did, the same rule changed 384 of 576 technical mentions on the demo,
242 of them previously untouched. Across 24 names the effect appeared
on 16 names and all 12 technical layouts.

Restricting the grammatical subject restored a zero on the new
controls. A single first-person example about talking to Jenkins over
HTTP broke that result. We rejected all four trials. For a future
comparison, cross the same subjects and verbs with human and software
referents, and hold the role constant when swapping the subject.
Include cases where even a human reader cannot distinguish the two.
The [counts](reported-speech.csv) describe a deliberately constructed
stress test with visible templates. They do not measure error rates
in everyday logs.

## The best review signal changed with the review budget

On [1,536 synthetic documents per adapter](review-budget.md#results),
we ranked whole documents without giving the ranker the annotated
positions. We counted completely uncovered identities among selected
documents and assigned equal probabilities to ties at the cutoff.
Counting the probes that added coverage selected more misses than
counting all probes that changed coverage on each of eleven adapters
at 154 reviews. Changes that remove coverage can point to false alarms
instead. On GLiNER X-Small the symmetric score selected an expected
72.9 overwritten technical targets, compared with 19.0 for the
directional score.

With 77 reviews, the directional score led nine adapters. With 307,
a check for documents with no replacements led ten. Its advantage
depended on the concentration of personal examples. Reweighting the
same technical documents reversed the comparison for GLiNER X-Small
and Newmean Small at the original 154 / 1,536 review fraction.
[Reproduce the ranking](review-budget.md#reproduction) before varying
the review cost or number of fields. Each document has just one
scored target and the directional score uses 32 extra inference runs.
Neither ranking was shown to improve actual human review.

## More serialization layers can first hide a disclosure and then create another

The same Node record had a company containing a literal quote. With
rules alone, each pool had six incomplete mixed records out of 80 at
both one and two JSON string wrappers, zero at three and 80 at four.
Full decoding could mistake the interior quote for a closing delimiter.
The old limit happened to leave the right escaping at depth three.
A detector tested at just one nesting depth can appear reliable.

The [printer experiment](node-records.md#four-changes-with-different-effects)
also found 46 desktop transfer outputs where all JSON layers parsed
but the schema changed. Resolving the coverage problem left a further
12 company replacements at depths three and four that disagreed with
the same compact value. Each depth repeats one quoted company across
six placements. The [paired results](node-records.csv) separate source
coverage, parse failures, schema changes, exact boundaries and agreement
on the comparable subset. Test another serializer with noncanonical
escaping before generalizing. None of the 55 older regression suites
contained the console table border pattern.

## A system can replace delimiters even when every marked span is exact

On Node console output we recovered quotes, commas and table dividers
across 172 desktop transfer documents. Every field coverage, exactness,
technical control and clean alarm count stayed the same. In a minimal
example, resolving a field on the visible line left a quote and comma
from wider raw predictions. The engine generated two additional fakes
for those fragments. Include syntax in exact output checks and measure
unmarked changes even on mixed documents where all marked values are
correct. [Reproduction and scope](node-records.md#delimiters-after-resolving-a-field).

## A broader negative control can undercount new damage

A proposed field rule left every rules-only validation message unchanged
but newly covered the action after a genuine first name in 540 of 1,080
cases, including `Alice disconnected`. On desktop WebAssembly the count
depended on how we defined the control. Checking everything after the
first name counted 446 newly affected records. Isolating the action
counted 482. A record with an already damaged separator or metadata
field could lose its action without becoming a new failure under the
broader definition. Counting newly covered source units also catches
extensions of partial masks.

The [field experiment](localized-fields.md#measuring-the-action-separately)
used twelve first names, English actions, ten labels and repeated
layouts. We added the paired action controls during development and
isolated the verb after selecting the rule. The accepted change kept
every action output unchanged. In a separate transfer panel, five of
twelve identities accounted for all newly covered whole misses in both
shipping configurations. Those five matched both name dictionaries.
Report dictionary membership alongside language and layout before
attributing gains to better handling of a language.

## Comparing decoded masks misses most disagreements between runtimes

Native GLiNER X-Small and WebAssembly differed on 145 decoded target
masks and 154 final target masks, yet only nine conditions belonged
to both sets. In 136 of the final differences even the ordered span
boundaries and labels throughout the document agreed. The engine
received different scores. Final error totals differed by just seven,
with 79 corrections and 72 regressions going from native to WebAssembly.
For Newmean Small the two runtimes always agreed on the target masks.

The [runtime comparison](context-runtime.md#results) held the shipping
adapters fixed and crossed 1,536 targets with 32 suffixes each. There
were no target-mask differences on exact repeats. The experiment
uses synthetic inputs and Node on one machine. It separates changes
in the model's coverage from changes after score-dependent resolution.
It cannot attribute differences to a particular numerical operation.

## An organization threshold changed coverage of people but no businesses

On the [matched desktop conditions](context-runtime.md#moving-the-cutoff),
changing the standalone organization cutoff from 0.50 to 0.51 removed
42 runtime disagreements and introduced 41. WebAssembly replaced less
technical text in 69 conditions but exposed some previously covered
text in 15 personal conditions. Across all nine settings, the business
targets never changed coverage. Only people whose names were everyday
words gained or lost coverage. A prediction with the wrong entity type
can still be the only thing covering a name.

Single-score interventions in both directions reproduced all 136
score-only disagreements. The organization cutoff explained 130 and
the address cutoff explained six. These were post hoc tests on the
same templates and one engine. The cutoffs apply to isolated guesses
after merging. Other evidence can exempt a span. Measure cross-type
losses and individual changes even when total disagreement barely moves.

## Requiring an existing mask can hide the cost of a second pass

With desktop WebAssembly, adding only resolved NFC replacements
that enclosed a same-detector replacement recovered 268 documents.
The new clean alarm count had to be zero because the policy required
an existing mask. It still covered 66 additional unmarked units in
19 already flagged clean documents. A stricter one-word variant
recovered just two documents and added 41 unmarked units overall.
No late containment variant recovered a wholly untouched occurrence
on either panel. Earlier containment recovered some, but it also
lost six covered units in the demo capitalization experiment.

The [paired study](second-pass.md#results) measured source masks on
synthetic development inputs. It did not synthesize coherent output
from overlapping replacements. Compare untouched occurrences, offset
losses and extensions of existing false alarms separately when
assessing a proposal that can act only on earlier decisions.

## Two occurrences can be fully covered and disagree about identity

In the [heading controls](accents.md#two-distinct-mechanisms), an
assignment filter had blocked full-name propagation before decorative
equals signs. Fixing the filter completed all 432 name pairs per
pipeline. Desktop still had 39 pairs without two matching full-span
pseudonyms, and demo had 37. A model fragment plus the remainder
filled by a rule could create a composite of unrelated fakes.

Reusing the eligible full declaration inside exact replacement edges
restored agreement on all of these examples under two salts. In the
larger transfer pool, all 24 remaining desktop disagreements concentrated
in a single spelling contrast, Weiß and WEISS. Count names and layouts
as well as documents. The study assumes the two mentions are the same
person. An explicit company conflict blocks reconciliation, but two people
can share an identical spelling.

## The direction of a model comparison matters for review

In the [mixed review study](mixed-review.md#finding-a-document-and-locating-its-error),
ranking by units the desktop pipeline added to demo selected an expected
216.3 validation documents with a wholly missed occurrence at 251 reviews.
In 215.3 it also pointed to a miss. Reversing the models, only 13 of
28.4 selected errors had that property. When both models miss the same
field, a disagreement somewhere else may identify a difficult document
without giving the reviewer a useful location.

At the same budget a one-pass measure of decoded versus final coverage
selected 44 of 88 desktop errors. Prioritizing documents with no
replacements selected zero. That last policy led on transfer. Compare
the same documents with an unrelated, reliably detected field added
before concluding that an empty output is a useful trigger.

## Finding more fields can expose part of an already detected value

The [multiline assignment study](empty-lines.md#a-new-detection-can-introduce-a-preserve-rule)
produced two scanner variants with identical output on both 11,520-row
pools and 384 sensitive continuation controls. A unit test distinguished
them. A second reading of `id=alice` inside a password could invoke
database ID preservation for `alice`. The original detection still
covered the entire token before resolution.

The unrestricted variant lost 2,688 marked units in 336 of 384
follow-up documents per pipeline without adding a single whole miss.
These are seven distinct values repeated under different conditions.
Skipping redundant nested readings preserved the baseline on every
continuation control while retaining all observed gains on child fields.
Test preserve rules as part of the output whenever a parser starts
emitting overlapping fields.

## Extending one field can remove a reference on another line

A [company boundary experiment](bare-lines.md#counting-the-cost-of-a-missing-short-mention)
compared early and late extension. A partial company field can be
the only seed for a short reference. Early extension gained 3,200
marked units but lost 688 in 120 rules-only documents. The old
detector had captured the first word of the business, which then
disappeared as a repeat seed. Desktop also gained 188 and lost 13
in two documents.

Completing only after resolving repeats eliminated those losses and
improved full-name agreement. The short form still uses its own
mapping. The test deliberately labels the abbreviation as sensitive.
Measure actual ambiguity and linkage quality separately before
equating the short form with the full business name.

## Nearly equal sensitivity counts can describe different records

In the [separator study](separators.md#results), changing two pipes to
slashes affected 483 decoded masks and 482 final masks in the same
1,152 desktop transfer pairs. Only 211 changed at both stages.
Replaying the original predictions on the changed input reproduced
206 final changes. Excluding the delimiters and padding left only one
change that required the text alone. The conclusion depends on which
positions the comparison includes.

One practical consequence was that three separately predicted people
could receive one shared replacement. Splitting before weak-span
filtering exposed four names in desktop development. Splitting after
acceptance retained their letters but cut into single addresses, even
with a person-only restriction on demo. The [final scope](separators.md#accepted-scope)
preserves standalone lists with three independent predictions. A
firm named after its partners can look identical. Test this ambiguity
on independently formatted business directories before generalizing.

## Matching worker totals can hide different exposed names

The [second built-worker study](shipping.md#verifying-name-and-continuation-fields-in-the-built-apps)
found 101 unsafe company reference documents out of 384 in native
desktop inference and 101 in Electron. One became safe and one became
unsafe. Native desktop and Electron also differed on 23 clean accent
records, although the net alarm count rose by only three. Node
WebAssembly reproduced the worker's full result digest on every
panel. This is evidence for replay on this machine and these inputs.
Check a different architecture and edit history before assuming the
same equivalence there.

## Terminal layouts accounted for most safety gains in the older panel

Of 164 desktop WebAssembly documents that became safe across 55 older
suites, 148 came from two terminal panels. On demo the same two panels
accounted for all 43. The 600-document benchmark had no changed output.
[The audit](shipping.md#full-regression-panel-through-the-name-list-change)
used identical cached predictions, checked gains and losses at every
marked position and found no coverage loss. All five configurations
also included 172 more unmarked terminal style units inside replacement
ranges while preserving the original style sequences. Reweighting the
panels or counting every masked control byte as damaged text would
change the apparent size or cost of the improvement.

## A replacement outside the target can change the review queue twice

In the [append experiment](review-appendix.md#results), the empty-mask
policy went from 213.5 expected whole-miss documents to 49.6 at a
922-document budget on desktop transfer when every row acquired one
redacted email. The errors were fixed by construction. A real rerun
also created 207 newly affected documents and cleared 73. The policy
then found 63.0 in expectation, exactly the uniform baseline.

A technical label that only desktop replaced lowered demo peer-based
selections from 580 to 489.8 with unchanged original decisions.
Disagreement on unrelated fields can attract review away from the
target, even when the score counts only additional coverage. Test
whether a score computed separately per field or line survives this
intervention, and measure how much text it asks people to inspect.

## The overlap group matters when supplying an exact detection

[Adding one annotated prediction](exact-additions.md#results) uncovered
no marked position in 2,299 disjoint desktop interventions or 23,179
disjoint demo interventions. With a partial overlap, each model had
one loss among 9,654 and 9,180 interventions respectively. The target
did not lose coverage. A different mark lost a letter or digit. Only
the demo case crossed a line and made a previously safe document unsafe.

Both losses were in validation. Reversing insertion order and lowering
the added score still produced losses. Neither did when starting without
the other model predictions. The study does not establish that the same
mechanism caused both. A separate development example showed that even
a score of 1 failed to rescue an organization interpreted as a field
label. Test this ambiguity with event labels and organization speakers
before changing the rule.

## An unchanged mask can hide changes to a name's replacement

On [long edited logs](worker-edits.md#partial-results-with-the-normal-cache),
all 96 Electron targets stayed fully covered after a one-word prefix
insertion. Nine changed the range, type or fake associated with the
target, comparing positions relative to the name. Undo reproduced the
entire original output in both built apps. [Clearing the cache](worker-edits.md#clearing-the-window-cache)
before every request reproduced the full sequence of 576 results per
app. The mapping changes persisted. Vary window placement independently
of the edit before attributing the changes to a boundary.

## Are returns diminishing on familiar examples?

The December 19 session suggests that further vocabulary exceptions
have limited reach. It also shows why the old regression panel alone
cannot tell us whether progress has slowed.

On the [same 386,633 synthetic rows](shipping.md#regression-panel-through-4471394),
the first nine engine changes through `4471394` changed 1,277 desktop
WebAssembly outputs without reducing the number of unsafe documents.
By [the last change](shipping.md#full-regression-panel-through-the-name-list-change)
at `61f546e`, that count had fallen from 21,127 to 20,963. The reduction
was **0.78% of previously unsafe documents**. Two terminal suites
accounted for 148 of the 164 gains. No marked position lost coverage.
This measure misses improvements to replacement consistency and syntax.
It also misses disclosures through linked replacements.

Two experiments help interpret that concentration.

- We retested an earlier [service rule](service-cross.md#results) with
  the engine frozen. It cleared 127 of 147 desktop alarms on familiar
  inputs and none in any of the seven other combinations. We deliberately
  chose services, commands and layouts outside the matcher. This shows
  which conditions the rule needs. It cannot tell us how often users
  encounter them.
- Late in the session, a scanner change recovered fields swallowed by
  [empty assignments](empty-lines.md#results). Among 8,064 marked fields
  in the transfer set, incomplete fields fell from 1,504 to zero on
  desktop and from 2,340 to four on demo. All 3,456 clean controls kept
  their previous outputs. Both sets shared layouts visible to the author.
  These are variations of one bug. The older panel excluded this study.

The later checkpoint still produced substantial gains on a newly tested
failure. We cannot estimate a trend in improvements per hour from one
session with overlapping jobs and changing test coverage.

For future sessions, record elapsed time including rejected trials.
Count a mechanism once when a minimal failing example, a causal change
and a regression test explain the repair. Group spelling and layout
variants under the same cause. Report mechanisms fixed per hour alongside
distinct incidents helped or harmed, newly exposed positions, clean
alarms and damage to useful text. Record review and mapping changes
separately. Compare sessions with similar time budgets and machine load.
If vocabulary changes consistently help as many independently authored
incidents per hour as structural fixes without extra damage, revisit the
priority given to structural work.

## A separator can acquire its own pseudonym

In the [styled assignment study](styled-assignments.md), the model
covered part of a color reset, an equals sign and part of a company.
A rule found the full company after removing the color commands.
Subtracting the rule's span left `=` as an organization, which the
generator gave a second fake. Preserving every styled assignment
separator restored 58 characters in desktop WebAssembly, but 19 edits
also changed a wider replacement. Restricting the change to isolated
separators next to rule-covered values retained 39 repairs and all
other mappings on those rows. No unsafe count changed. Compare source
offsets and pseudonyms in addition to coverage when repairing syntax.

## Condensing a log can increase model sensitivity but reduce it after resolution

In [2,304 long ticket pairs](ticket-scope.md#compression-changed-sensitivity-in-opposite-directions),
changing a distant declaration changed the raw desktop target mask in
zero pairs with the repeated block intact and 164 after condensation.
After resolution, the corresponding counts went from 265 to 229.
Only 143 pairs reacted in both conditions. A smaller total can hide
newly sensitive cases.

On the demo, switching to condensed input improved dialogue coverage
in 126 cases and reduced it in two when the declaration came first.
When it came last, four gained coverage and 76 lost it. Each order
had 768 inputs. The direction held with matched token counts within
pairs. These six layouts share one repeated diagnostic block. Test
different wording and block lengths before generalizing the effect.

## The model ranking reversed when only the semantic input changed

The [December 20 desktop comparison](desktop-choice.md#isolating-terminal-color)
kept 768 styled documents, their annotations, local weights and the
resolver fixed. With raw input, Electron GLiNER left 780 whole occurrences
exposed and Nym Small 135. Giving each model and its adapter the visible
text, then projecting the predictions back to the same input, produced
9 and 25. Native inference reproduced the reversal (781 vs 135 to 9 vs
25). GLiNER introduced 108 new clean alarms in Electron and Nym newly
exposed 16 whole occurrences. Neither proposal passed the preservation
and recall criteria.

In contrast, [replaying fixed predictions](desktop-choice.md#what-changed-when-the-pipeline-changed)
through two revisions of the common engine and two policies per model
kept the same whole-miss winner on the 2,304 historical documents.
Whole misses and documents retaining any identifying text gave different
answers. Check the same examples before attributing an apparent change
of rank to engineering. The color comparison is post hoc. It reuses 12
authored scenarios and 16 party groups. The sizes of the effects do not
estimate how often this happens in use.

## A syntactically valid replacement can change a control character

In [an embedded JSON string](desktop-choice.md#why-the-nested-parse-check-mattered),
a prediction consumed the last letter of a newline escape. In one native
GLiNER output the fake began with a lower-case t. Both layers parsed,
but the resulting text contained a tab and the fake lost its initial.
In 38 other outputs the inner parse failed. At `fc51c0b` the resolver
preserves a validated control when a semantic edge cuts it. This changes
the replacement for affected spans because the seed now excludes syntax.
A useful regression check serializes the expected text with the generated
value and compares the _bytes_, including escaped separators. See
[the tests](../../tests/json-payload.test.ts). Other encodings and
truncated records need separate checks.

## Additional model agreement did not remove the same false positives

On a [paired JSON development probe](desktop-choice.md#adapter-and-policy-experiments),
reading a title-cased value alone recovered 16 whole misses but added
six clean alarms. Reading the same normalized value in context recovered
ten and added three. Requiring both exact predictions reproduced the
in-context outputs on all 572 probes and all 6,496 development examples.
The errors can coincide even when the prompts to a classifier differ.
Try independently generated ambiguous labels before expecting a second
reading of the same model to improve precision. Neither protected campaign
final was used.

## A single space across a color reset can change the entire name decision

On the [variable log pairs](desktop-choice.md#when-a-prediction-crosses-the-color-reset),
the Nym adapter read identical visible text, yet 30 more names went
entirely uncovered when projected back into colored logs. Every new
whole miss was in one dialogue layout. Replaying a fixed 0.99 person
prediction on 16 names at two positions covered all 32 names in both
renderings. Including just the next space crossed the terminal color
reset and left all 32 styled names visible. The same longer predictions
still covered the names in plain text.

The [semantic noise filter](../../src/core/detect/semanticNoise.ts)
rejects square brackets before terminal processing removes the styles.
A reset contains an opening bracket. In the isolated filter, replacing
that bracket with a space restored all 32 predictions. This deliberately
malformed reset is a control only.

Run `node scripts/studies/desktop-boundaries.ts` without model files.
This isolates a downstream failure in one layout. It cannot attribute
all 30 real differences to the same cause. Vary the location of the
reset relative to the predicted boundary and test interior styles
before adopting any rule that shortens predictions.

## Identical GLiNER logits can expose different people after offset assignment

Moving a single character that tokenizes to nothing from the end to
the beginning kept all six GLiNER X-Small tensors identical. Across
192 positive development examples, the count retaining identifiable
text changed from 3 to 186. The [controlled replay](desktop-transfer.md#holding-every-model-input-fixed)
used the same logits on both sides. The word mask omitted the empty
word but the decoder's offsets still included it. Filtering the offset
table recovered all 183 affected documents, at the cost of 24 new
alarms on 192 controls.

This changes the interpretation of the earlier terminal experiment.
Stripping styles can change model context and repair an indexing
mismatch at once. Check word-mask cardinality against source offsets
before attributing a reversal to model quality. The experiment is
specific to this tokenizer and adapter. The [style regression screen](desktop-transfer.md#real-style-commands-in-the-development-panel)
also found three new partial exposures from the offset repair, all
on the same name. Neither ranking alone nor a count of whole misses
would have revealed this cost.

## Whole misses, unsafe documents and persistent misses favor different choices

In the [independently authored comparison](desktop-transfer.md),
the desktop GLiNER worker left 609 documents unsafe and wholly missed
596 marks. The Nym worker left 538 unsafe but wholly missed 670.
The same 96 incidents appeared in three positions and three styles.
Nym wholly missed fewer distinct strings at least once (136 vs 142)
but more strings in every rendering (21 vs nine). Switching introduced
342 whole misses and recovered 268. The styles and repeated positions
are deliberate stress conditions. We do not know their prevalence.

Another treatment replaced only the escape character with a space in
the GLiNER model input. The number of newly unsafe documents was zero.
Fifteen marks nonetheless became whole misses. Nine had been partial
and six fully covered. A separate mark in every one of those documents
was already exposed. Compare occurrence identities within documents
even when testing a rule against a zero-regression requirement.

Reproduce with the [worker comparisons](desktop-workers.csv) and
[stability counts](desktop-stability.csv). A new sample of independent
incidents could change the ordering. Count the same entities under all
renderings and report both directions of each change.

## Resolution reversed a ranking on frozen evidence

On 1,374 styled marks, GLiNER proposed no coverage on a letter or
digit for 455 marks and Nym for 563. After resolution and replacement,
the same source-only counts were 551 and 531. GLiNER lost its last
covered letter or digit on 124 marks and gained its first on 28.
Nym lost five and gained 37. The raw ranking held on plain inputs.
The [adapter trace](desktop-transfer.md#the-engine-reversed-the-order-on-the-same-proposed-spans)
reproduced every raw and visible Electron result. The application
adapters already apply model-specific processing. The counts measure
available evidence, not intrinsic model quality.

On the same styled inputs, changing just the semantic input to visible
text reversed the ranking again. Under the primary scorer, which
ignores some organization connectors, GLiNER went from 554 whole
misses to 145 and Nym from 531 to 295. The raw advantage for Nym
vanished when the ten database incidents were removed. The visible
advantage for GLiNER survived every single-family omission.
Both interventions introduced new exposures and clean alarms.

Given identical visible semantic input, highlighting individual
values still caused 64 new whole misses in GLiNER and 20 in Nym
compared with plain records. In 63 and 17 respectively, changing
the bracket in the projected style command to a space let the
isolated semantic filter retain evidence it previously rejected.
The command is no longer valid in this artificial control. Test a
repair separately with real commands, literal brackets and full
conflict resolution on unopened layouts.

## Edit cost depends on how many eligible lines change

On [long prefix edits](desktop-transfer.md#repeated-edits-in-electron)
a supplemental Nym reading added 576 window requests, 480 of which
reused cached logits. Median edit latency moved by less than two
milliseconds in either pass. On [shorter logs](desktop-transfer.md#editing-several-candidate-lines)
with eight extra readings, changing the header left all eight
cacheable. Median latency was about 68 ms with the additional readings
and 50 ms without. Refreshing all eight increased the median to
132 ms with the added readings. The ninth eligible line received no
second reading. Five revisions of one name accounted for all five
improvements in eighth position.

These measurements come from one Apple M1 Pro. Idle baselines and
thermal readings were recorded but competing work was unknown.
Repeat on another machine and vary the edit location and number
of invalidated windows before making a speed claim.

## Ranking a location and deciding when to ask for review are separate tasks

The [score probe](desktop-transfer.md#exploratory-review-without-another-inference-pass)
summed Nym's token scores for personal and company names outside
replaced text and styling. In 172 top-ranked independent documents it
pointed to a wholly missed name or organization 44 times and a partial
miss another 103 times. A nearby-word rule on the same documents
located three whole and 97 partial misses. The score had most of its
advantage on complete values.

At the same cutoff, the [older panels](desktop-review-fixed.csv)
gave much less favorable results. The score located one of 56 whole
misses in variable logs and none of the 36 in long edits. With no
cutoff, the top token located a whole miss on every one of those
documents. All 36 edit misses involved the same name. Lowering the
cutoff enough to include them all would have flagged 951 of 2,240
Node-generated records with no remaining marked exposure. These
rates describe the test panels and their repeated layouts. They are
unsuitable for estimating real review burden. Check against a simple
adjacency rule and measure actual reviews per identity found before
adding a warning.

## A style byte outside the final name can still affect linked replacements

A [mapping audit](desktop-transfer.md#unchanged-boundaries-can-still-produce-different-pseudonyms)
found two changed pseudonyms on retained source ranges in one
independent incident. The detector had included the final `m` of the
opening color command in a name used to derive earlier name parts.
The projected full-name range excluded that character. The two
mentions therefore used different identities during generation.

A [controlled replication](desktop-style-identity.csv) injected a
prediction on the second mention of 16 names, with and without a
middle word, under two salts. Moving its start one character earlier
to include the `m` produced different outer words for the two
mentions in all 64 styled cases. All mentions remained covered.
With exact boundaries, three cases still had different outer words
after an apostrophe caused a retry. Middle words could also differ
because their sub-seeds depend on the whole span or the component.
All 64 plain pairs agreed. The study deliberately repeats identities
and uses a single generator locale. Measure linkage independently of
span coverage, including cases with clean offsets and a retry.

## The worker with fewer whole misses can lose more fully covered mentions

On the December 20 synthetic desktop panel GLiNER missed 596 mentions
entirely and Nym missed 670. Among the disagreements, GLiNER wholly
missed 217 mentions that Nym covered fully. Nym wholly missed 124 that
GLiNER covered fully. The ordering changes because Nym lost the remaining
coverage of 218 partially covered mentions, against 51 in reverse.

A newly unsafe document count misses 25 of those 124 regressions and
85 of the reverse 217. Another mention already left the document unsafe.
The [paired audit](article-review.md#where-a-document-flag-misses-a-regression)
includes the reproduction and explains a separate 21-unit discrepancy
between raw and visible excess. These are exploratory source-range
counts across nine renderings of 96 incidents. Verify the copied text
in fresh exports and count incidents separately before generalizing.

## Weighting incidents equally can change the winner on styled logs

Two replays of the December 20 traces reproduced all 48 original
GLiNER versus cached Nym desktop rows. With one source score, whole-block
styling gave GLiNER 96 whole misses against 165 for Nym at the adapter,
then 158 against 156 after replacement. Weight each incident equally
instead of each mention and the final Nym minus GLiNER gap changes
from −0.29 to +0.58 percentage points. Equal family weights give +0.30.
The gap still moved toward Nym under every single-family omission.
Of 96 incidents, 22 moved toward Nym, two toward GLiNER and 72 tied
on the change in gap.

See the [stage counts](replication-history.csv) and [protocol](sealed-protocol.md).
For this historical replay use suite `independent` with the December 20
raw workers and their traces. It describes a synthetic panel already
used for development. The planned fresh comparison uses all 12 new
families and reports both weighting choices, whatever the result.

## Disjoint predictions can still compete for repeat coverage

A correct addition can join a nearby name and remove its value as
a source of repeat evidence. The [controlled study](repeat-interventions.md)
found 23 remote losses in 220 disjoint additions across slash and
comma layouts on the demo follow-up. Every loss was full to whole.
With pipe and newline layouts none of 235 disjoint additions lost
coverage. Disabling only gap merging restored the lost positions on
the same predictions but introduced new unsafe documents on historical
desktop inputs. These are deliberately constructed collisions.

A technical line with no final replacements can still supply repeat
evidence. In 44 GLiNER joined-reference cases removing such evidence
uncovered the entire reference while the technical line stayed intact.
Auditing final replacements alone misses this dependency.

## A diagnostic template can help distinguish two possible surnames

An [observer](observer-study.md) given the template and only the
exported program line chose correctly between two surnames in 48 of
64 assignments. A fixed guess scored 32. Only two of four variable
templates supplied the advantage. Excluding the name line from repeat
evidence reduced desktop accuracy to 33 but also broke all 11 observed
surname matches on genuine references at the default salt. The names
were deliberately chosen for collisions. No real-world rate follows.

## The pipeline narrowed the gap again, but the ranking held

The [December 21 replication](sealed-results.md) followed a protocol
frozen before receipt of a new synthetic panel. Across 447 whole-block
mentions the Nym minus GLiNER gap fell from +66 to +10 whole misses.
GLiNER lost all identifying coverage on 43 mentions and recovered some
on six. Nym lost none and recovered 19. Most of the movement came from
the initial leader losing coverage. The historical change of winner
did not repeat on the primary comparison.

The standalone block did reverse (+12 to −6). The same incidents placed
early in longer text did not (+31 to +13). Both gaps moved by exactly
18 mentions. Omitting one family changed the primary winner even though
its own gap stayed at +13. Report the change and the starting gap
separately. Vary context and placement independently before attributing
this difference to position. See the [86 groups](sealed-stages.csv)
and [frozen protocol](sealed-protocol.md) for reproduction and limits.

## Completing a name can turn a given name into an interior word

In the [single-addition replay](sealed-results.md#adding-a-correct-prediction-can-uncover-a-later-reference),
one of 88 eligible GLiNER incidents lost coverage on another line.
An overlapping prediction captured a preposition before a given name.
After adding the exact full name, the replacement included the preposition,
given name and surname. A later reference to the given name lost all
five letters of coverage. The full name gained nine source units.
Both the net count and the unchanged unsafe flag concealed the loss.

Two placements reproduced it. In a third the final span started at
the true name and the reference remained covered. This is a reason
to test how the resolver derives repeat evidence from merged names.
The placement comparison alone cannot isolate the cause. The linked
report gives source offsets, control edits and the distinct opportunity
counts for both pipelines.

## December 21 · Local predictions and terminal names

On the [matched context panels](context-results.md), Nym Small's
token classifier supplied no winning person or company label for any
whole miss. In isolation it predicted all 101 transfer person misses
exactly. Four names accounted for the 101 cases. Forty-nine predictions
fell below the extra reading's score cutoff and 52 lacked supporting
evidence. The resolver alone cannot recover a prediction it never
receives. A key substitution at fixed token count recovered 168 whole
misses and introduced five, so document length alone cannot explain
this behavior. The repeated log keys also change the nearest context.

Adding an organization reading to the person reading recovered 41
transfer whole misses across four companies and introduced three
alarms on one technical label. The [GLiNER terminal proposal](context-style.md)
also looked promising until tested on controls that began with given
names. Neither earlier independent panel triggered that proposal.
On fresh terminal cases it improved 180 positive documents and newly
changed 82 controls. Report how many distinct values a proposed
repair touches, including on panels where no regressions appear.
Both comparisons use authored synthetic controls. Test on new
incident types before inferring how often this happens in use.

## December 21 · Changing the label on a record

The [cue experiment](context-cues.md) held a sentence fixed and
changed a record type to give the same words a different meaning.
With both supplementary readings, Nym Small recovered 30 whole misses
when the type was on a different line. Every matching technical
control became a new alarm. When the type was inline, the same
strategy recovered 52 and left 44 matching controls clean. The
additional readings gained 48 successful pairs and lost one, all
inline. A successful pair requires coverage and a clean control.
The number of successful pairs changed from 119 to 166 of 1,152.
GLiNER X-Small succeeded on six. All workers struggled with these
deliberate homonyms. A useful follow-up would vary the size of the
local input, retaining adjacent type information without changing
the target sentence or acceptance criteria.

## December 21 · Correcting a linked name without changing coverage

A terminal command can end inside the prediction that supplies the
identity for another occurrence. Projecting the replacement offsets
onto visible text did not correct that identity. The [owner repair](context-owner.md)
keeps the previous ranges and changes the owner only on a complete,
equally spelled styled repeat. It restored agreement in 62 of 64
controlled two-word examples. All 64 three-word examples still differed,
63 in the middle word alone. The real Nym worker changed 30 of 2,304
new documents and gained only two additional full matches among
1,549 covered pairs. The GLiNER worker did not trigger the change.
Both salts agreed on those totals. Do not extrapolate a large effect
from an injected prediction to a pipeline that rarely produces it.
The next mapping experiment should isolate middle-word generation
and retry behavior, preserving existing agreements and checking
predictable unmarked words for newly shared pseudonyms.

## December 21 · Local context helps when the adjacent line carries the type

On the [follow-up cue panel](context-nearby.md), replacing an isolated
line reading with a three-line reading gained ten successful pairs and
lost one when the type was adjacent. Across all four positions it gained
12 and lost 11. More context helped with a nearby declaration but
reintroduced errors on previously useful isolated sentences. On the
original pilot it introduced 49 whole misses and recovered two. Both
readings remain experimental.

Treating additional coverage as a possible review signal also gave
different results by panel. On December 21's opened incidents, flags
from either reading overlapped 134 of 442 wholly exposed annotations.
The flagged documents contained another 37 whole misses outside the
flags. None of the controls were flagged. On fresh cue pairs, 93 of
171 flagged documents were controls. Requiring agreement selected nine
whole misses in 56 documents, close to the random expectation of 8.22.
These are simulated review locations. We have no measurements of human
review or actual export behavior under such a policy.

On the [follow-up role pairs](context-nearby.md#exploratory-check-with-the-clean-desktop-build),
the shipping desktop worker left zero plain-text names wholly exposed
yet changed the same value in every technical control. With terminal
color, no positive received complete coverage. Across 1,152 pairs,
GLiNER never both covered the identity and left the control alone.
Nym trial 147 did so 21 times. This is a deliberately difficult
role-switching test with 24 base values. Report both outcomes and
the input rendering alongside the joint count.

## Whole misses and full coverage can increase together

We revisited the saved states from the [December 21 replication](sealed-results.md)
after the study. For each of the 447 whole-block mentions, compare the
adapter state to the final state using the same source score. The columns
give the final counts. No mention changed state at the policy boundary.

| Worker              | Adapter state | Covered | Partial miss | Whole miss |
| ------------------- | ------------- | ------: | -----------: | ---------: |
| GLiNER X-Small      | Covered       |      15 |            0 |          1 |
| GLiNER X-Small      | Partial miss  |       9 |          353 |         42 |
| GLiNER X-Small      | Whole miss    |       6 |            0 |         21 |
| Nym Small trial 147 | Covered       |     321 |            0 |          0 |
| Nym Small trial 147 | Partial miss  |       0 |           33 |          0 |
| Nym Small trial 147 | Whole miss    |      18 |            1 |         74 |

GLiNER went from 16 fully covered mentions to 30 while whole misses
rose from 27 to 64. Of the 43 new whole misses, 42 lost partial coverage.
We cannot infer how useful the lost fragments were to an observer.
Count all three states before attributing a narrower gap to better
protection by the second worker.

To reproduce with the retained panel, follow the [replay instructions](sealed-protocol.md#reproduction).
Run this in the output directory. In [renderer order](../../scripts/studies/transfer-panel.ts)
each placement contains three positives then three controls. Index 1
in each group of six is the whole-block positive.

```python
import json
from collections import Counter
from pathlib import Path

rows = json.loads(Path("report-states.json").read_text())
assert len(rows) == 1728
for model in ("g", "n"):
    states = [s for row in rows[1::6] for s in row[model]]
    assert len(states) == 447 and all(s["policy"] == s["adapter"] for s in states)
    print(model, Counter((s["adapter"], s["final"]) for s in states))
```

## Styling changes the trade-off between whole and partial misses

In a post hoc sensitivity check on the [December 21 desktop results](sealed-desktop.csv),
we gave each partial miss unit cost and each whole miss cost `w`.
Switching from GLiNER X-Small to Nym Small trial 147 changed the total
by `174 × w − 451` across all nine renderings and by `10 × w − 319`
on whole blocks alone. The break-even ratios are 2.59 and 31.9. On
plain text GLiNER had fewer of both kinds of miss.

For each row, divide `beforePartial − afterPartial` by
`afterWhole − beforeWhole` when Nym trades fewer partial misses for
more whole ones. These are thresholds for the stated mix of rendered
mentions. They ignore damage to technical text and do not estimate the
cost of exposure. Repeat on new incident families and report the input
mix before using a weighted score to select a default.

## The mix of people and organizations can change the winner on styled blocks

A review of the December 21 draft identified a difference by role in
the final desktop counts. We checked the original traces and extended
the comparison to the [source score](../../scripts/studies/transfer-trace.ts)
at both stages. This is a post hoc analysis of the same two panels.
Each cell below counts whole misses for GLiNER X-Small / Nym Small
trial 147. The shift is the final Nym minus GLiNER gap less the
adapter gap, in mentions.

| Whole block | Role         | Mentions |  Adapter |    Final | Shift |
| ----------- | ------------ | -------: | -------: | -------: | ----: |
| December 20 | Person       |      471 | 66 / 106 | 122 / 95 |   −67 |
| December 20 | Organization |      216 |  30 / 59 |  36 / 61 |    −4 |
| December 21 | Person       |      240 |  19 / 39 |  45 / 20 |   −45 |
| December 21 | Organization |      207 |   8 / 54 |  19 / 54 |   −11 |

People accounted for 67 of the 71 mentions by which the first gap
moved toward Nym and 45 of 56 on the second panel. For people alone
GLiNER started ahead and Nym finished ahead on both panels. For
organizations GLiNER led throughout the two pooled comparisons.
The final ordering within each role also held at each of the three
placements on each panel. Repeated placements share the same names.

Keep the final miss rates within roles fixed. At the first panel's
person share (471/687), Nym leads by 0.29 and 1.83 percentage points
on the first and second panels respectively. At the second panel's
share (240/447), GLiNER leads by 2.28 and 2.24 points. To reproduce,
weight the difference in person miss rates by the chosen share and
the organization difference by its complement. The desktop scorer
counts three more GLiNER organization misses on December 20, so it
gives a different magnitude. This arithmetic cannot separate role
from layout, language or the known offset problem. Repeat with
corrected coordinates and matched layouts before attributing a cause.

For the [first](desktop-transfer.md#repeating-the-trace) and
[second](sealed-protocol.md#reproduction) trace runs, match each
worker's corpus, trace and output digests before counting. For each
positive `block` row at index `i`, group annotations by `gold.type`
and placement. Count `evidence` returning `whole` separately on
`trace[i]` and on `records[i].ranges` converted to start/end objects.
The sums match the `block` rows in [exploration](replication-history.csv)
and [replication](sealed-stages.csv). Recounting the second panel
requires the retained synthetic inputs.

Across all nine renderings the December 21 desktop records also let
us hold severity fixed when changing the unit of analysis. Count
positive records with a nonempty `wholeIndexes` list, then those with
either that list or `partialIndexes` nonempty. GLiNER had fewer
documents with a whole miss (198 versus 325 of 864). Nym had fewer
with any miss (410 versus 551). Each ranking agrees with counting
mentions at the same severity threshold. Changing the threshold alone
is enough to reverse the ranking here.

## Terminal styling turned most fully covered GLiNER mentions into partial misses

After review, we paired plain and whole-block versions of the same
December 21 incidents at each placement. Of the 436 mentions fully
covered by GLiNER X-Small in plain text, 30 stayed covered, 349 became
partial misses and 57 became whole misses. No other mention gained
full coverage. Counting only new whole misses would overlook most
of these regressions.

| Full source coverage out of 447 | Plain adapter | Block adapter | Plain final | Block final |
| ------------------------------- | ------------: | ------------: | ----------: | ----------: |
| GLiNER X-Small                  |           441 |            16 |         436 |          30 |
| Nym Small trial 147             |           337 |           321 |         356 |         339 |

Most of the GLiNER difference already existed at the adapter.
The [coordinate probe](desktop-transfer.md#holding-every-model-input-fixed)
suggests an explanation. To test it on these inputs, decode identical
scores with both source mappings and count which losses persist.
Removing styling before inference can change the scores too.

For a recount, use the [retained replay](sealed-protocol.md#reproduction)
and the `rows` loaded above from `report-states.json`. Pair
`rows[0::6]` with `rows[1::6]` in renderer order. Within each pair
match annotations by index for each worker. Cross-tabulate the two
`final` states and count `covered` separately at each stage. The
447 rendered mentions reuse 149 authored occurrences. This comparison
measures one terminal style and does not establish a deployment rate.

## GLiNER proposals often start and end one word early on styled blocks

A reviewer simulated a one-word displacement of the first panel's
annotations. We checked the predicted boundaries against the recorded
GLiNER X-Small proposals on both panels. This was a post hoc comparison
of existing traces. No new model scores were computed.

For each annotation, take the first and last intersecting units from
Leshy's [word splitter](../../src/core/detect/semantic/gliner/processor.ts).
Punctuation can be a unit and a unit may extend beyond the annotation.
Count a match if any proposal has exactly those outer boundaries,
ignoring type. For the displaced comparison move **both** indices one
unit earlier. The tests can match different proposals in the same row.

| Match criterion                                                 | December 20 | December 21 |
| --------------------------------------------------------------- | ----------: | ----------: |
| Rendered mentions per condition                                 |         687 |         447 |
| Plain, original indices                                         |         568 |         436 |
| Plain, one earlier                                              |           5 |           0 |
| Block, original indices                                         |           3 |           3 |
| Block, one earlier                                              |         569 |         433 |
| Same mention matches original in plain and one earlier in block |         552 |         432 |
| Block, one earlier among adapter partials                       |   485 / 538 |   397 / 404 |
| Block, one earlier among partials that became whole misses      |     49 / 54 |     42 / 42 |

On December 21, 41 of the 42 partial-to-whole losses also had an
original-index match in plain text. The pattern is consistent with the
[tokenless escape character](desktop-transfer.md#holding-every-model-input-fixed).
The ranges cannot tell us whether the model scores were identical,
which competing span survived, or how many losses a repair would avoid.
The three placements repeat the same authored mentions. Do not treat
these counts as independent trials or generalize to other renderers.

To reproduce, use the [first](desktop-transfer.md#repeating-the-trace)
or [second](sealed-protocol.md#reproduction) GLiNER trace. At the repository
root set `suite` to `independent` or `sealed` and `file` to the corresponding
trace JSON path. The second requires the retained panel in `LESHY_SEALED_PANEL`.

```sh
node --input-type=module - "$suite" "$file" <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WordSplitter } from "./src/core/detect/semantic/gliner/processor.ts";
import { digest } from "./scripts/climb/score.ts";
import { desktopCases } from "./scripts/studies/desktop-choice.ts";
import { evidence } from "./scripts/studies/transfer-trace.ts";

const [suite, file] = process.argv.slice(2);
const rows = desktopCases(suite);
const pass = JSON.parse(readFileSync(file, "utf8"));
assert.equal(pass.model, "gliner-trace");
assert.equal(pass.corpus, digest(rows));
assert.equal(pass.traceDigest, digest(pass.trace));
assert.equal(pass.outputs, digest(pass.records.map((r) => r.output)));

const splitter = new WordSplitter();
const hits = (i) => {
  const { input, gold } = rows[i];
  const words = [...splitter.split(input)];
  return gold.map(({ start, end }) => {
    const a = words.findIndex((w) => w[2] > start);
    const b = words.findLastIndex((w) => w[1] < end);
    assert(a >= 0 && b >= a);
    return (d) => pass.trace[i].some((s) =>
      s.start === words[a + d]?.[1] && s.end === words[b + d]?.[2]);
  });
};

const counts = { plain: 0, plainLeft: 0, block: 0, blockLeft: 0, paired: 0,
  partial: 0, partialLeft: 0, lost: 0, lostLeft: 0, lostPaired: 0 };
for (const [i, row] of rows.entries()) {
  if (row.format !== "block" || !row.gold.length) continue;
  assert.equal(rows[i - 1].id, row.id.replace(/block$/, "plain"));
  const plain = hits(i - 1), block = hits(i);
  const ranges = pass.records[i].ranges.map(([start, end]) => ({ start, end }));
  for (const [j, mark] of row.gold.entries()) {
    const left = block[j](-1), paired = plain[j](0) && left;
    counts.plain += Number(plain[j](0));
    counts.plainLeft += Number(plain[j](-1));
    counts.block += Number(block[j](0));
    counts.blockLeft += Number(left);
    counts.paired += Number(paired);
    if (evidence(row.input, mark, pass.trace[i]) !== "partial") continue;
    counts.partial++;
    counts.partialLeft += Number(left);
    if (evidence(row.input, mark, ranges) !== "whole") continue;
    counts.lost++;
    counts.lostLeft += Number(left);
    counts.lostPaired += Number(paired);
  }
}
console.log(counts);
JS
```

## Correct coordinates can expose a field that a wrong boundary partially hid

The [fixed-score replay](coordinates/README.md) traced every original
December 21 block loss on the frozen desktop engine. Forty-one of 43
lost their last coverage in the noise filter. Ignoring only the bracket
in ANSI commands changed zero block outputs. Ignoring all punctuation
checked by that predicate restored some coverage on all 41 but left
full coverage at 30 of 447. A remapped word lookup with the original
filter brought it to 435. The [upstream probe](coordinate-upstream.md)
also reproduces the shift on a two-word name with identical tensors.

The same lookup introduced three whole misses. The original prediction
stopped inside an organization name. The corrected span ended just
before a colon, so the engine classified it as a field name. All three
placements of one incident reproduced the failure. It also occurred
in plain text. Bypassing the field-name check restored all three, cost
four additional control alarms and damaged unmarked text in four
more positives. In a separate failure, one fully covered person still
appeared literally in the output. Score exported text alongside offsets.

The [stage paths](coordinates/sealed-paths.csv) also separate recovery
by repeated mentions from the extra Nym detectors. Ten of 19 Nym
recoveries first appeared during repeat filling. Nine appeared at
detector combination. Six of those nine disappeared when the two
contextual detectors were removed. All 19 were people. Interpreting
these as a benefit of the model alone would count configuration effects
and ignore the number of initial misses available for recovery.

Use the [reproduction commands](coordinates/README.md#verification-and-reproduction)
to compare both decodes, the matched bypasses and the independent source
mask recount. The panels were open when we designed the intervention.
The bypasses diagnose these inputs. Before adopting a repair, test new
labels and organization names on both sides of delimiters and match
the control alarm budget on development data.

## A stable false-alarm count can hide more damage in the same documents

In the [GLiNER boundary study](boundaries/README.md), filling uncovered
words of an existing match fixed many partial exposures without adding
a single clean-document alarm. The final rescue policy still replaced
658 additional visible UTF-16 units across 87 December 20 controls
and 262 across 32 December 21 controls. All had existing replacements.
On the terminal suite it replaced 370 extra units without repairing
a single miss. Count newly replaced offsets even when the document
classification is unchanged. Check mapping changes separately when
a name is split across independently generated fakes.

The same [replay](boundaries/README.md#reproduction) fully covered all
14 mentions newly missed by the corrected lookup. Six were fully and
eight partly covered originally. Three partial cases that survived the
first repair came from one chat transcript. The three December 21 losses
were placements of one organization. These repairs use known failures.
They neither establish transfer nor preserve most of the corrected
lookup's gains on previously untouched mentions.

## A technical classification does not establish where a label came from

On [development incidents](boundaries/broad.csv), adding technical
labels to a second GLiNER prompt and accepting a strong competing vote
cleared 138 of 581 alarms without losing marked positions. On
[matched suppliers and controls](boundaries/challenge.csv) that policy
cleared 35 alarms and introduced 15 whole misses. Requiring two distinct
UI classifications with separate cues still introduced six whole
misses on [paired captions](boundaries/pair.csv). The displayed line
was identical in each pair. The preceding sentence explained whether
the label came from a person or from translation resources.

Even an address predicted beyond the populated word grid can cover a
real location. The most restrictive [ending filter](boundaries/locations.csv)
cleared 16 alarms but exposed a city in a German shipping message.
The same model supplied the technical vote and the absence of an
ordinary visible-text prediction. These signals can fail together.
In a [seven-setting sweep](boundaries/README.md#could-a-higher-technical-score-alone-be-enough),
the only technical threshold that lost no marked positions changed no
outputs. The [study and commands](boundaries/README.md#false-positive-experiments)
document the adaptive sequence of stress tests. Its counts measure
these synthetic renderings, not the frequency of ambiguous UI text in
real logs.

## Complete coverage can still produce the wrong type of replacement

The [single-name audit](extension/methods.md) revisited the 30 expansions
from the [boundary study](boundaries/README.md). All 30 covered the
complete marked string and matched direct generation as a person under
two salts. Only 27 were annotated people. In three [December 20
placements](extension/old-independent.csv) of a single support incident,
the company `Opal Fen` was partly masked as a person in the baseline.
Expansion turned that partial match into a complete person replacement.
It introduced no extra unmarked replacement and no type change at an
unchanged range. Neither check required the new range to have the right
type. The [worker comparison](extension/historical.json) reproduced
the outputs on all 28 changed documents.

Count expanded ranges by both boundaries and annotated role. Checking
a replacement against a generator that has already been told the type
tests the derivation, leaving the classification assumption untested.
These were previously selected changes, excluded from the new comparison.

## An exact name prediction can still be unusable for expansion

In the [independent validation](extension/README.md), the client panel
had 1,093 partially covered person mentions. For 958 of them the aligned
GLiNER prediction matched the complete name in styled input. In every
one of those 958 cases the old match extended outside the name. A policy
that only enlarges an existing match could use none of those predictions.
Measure containment separately from overlap before tuning recognition
or confidence. Moving the old match instead could expose text.

The operations panel had one complete repair. Behind a colored DEBUG
prefix, changing only the role of `Nadia El Idrissi` from `employee`
to `monitoring_plugin` preserved the expansion from the first word to
the entire display name. The [person score](extension/expanded.csv)
rose from 0.888 to 0.899. A minimum score cannot keep the repair and
exclude this control. The other 29 additional replacements on controls
came from variants of a single fixture template. All 30 controls already
had alarms, so the document alarm count stayed flat.

The [trace](extension/trace.csv) is a diagnostic after the frozen
comparison. The two authors used the same model family and assigned
roles to synthetic strings. The matched pair demonstrates a failure
of this policy, without establishing how often it occurs. The
[reproduction steps](extension/methods.md) cover both panels and
the worker check.

## Fewer crossing predictions can mean worse displacement

With identical visible records and four terminal resets, moving one
reset ahead of each record produced 124 crossings among 124 exact
aligned person predictions. Moving all four ahead produced zero
crossings among 125. All 125 shipping predictions missed the name
entirely at those same score positions. The [word-index trace](crossing/trace.csv)
reconstructs both placements. The number of skipped words before the
name determines when the displacement exceeds its width. The model
inputs can change between placements. Within each placement, the
two decodes use the same scores.

On the [previously opened name panels](extension/README.md), 1,756
of 1,768 final crossings of partially covered names with an exact aligned
prediction already had the same bounds, detector, type and score before
resolution. The other 12 grew at grapheme completion. With only the
overlapping predictions, all 1,768 ranges returned. With those predictions
removed, 160 still returned at repeat propagation. Rules alone reproduced
none. A local prediction can therefore be sufficient without being
necessary for the final error. See the [ablations](crossing/stages.csv)
and [commands](crossing/methods.md). These are related synthetic
renderings, not independent incidents.

## A separator can affect the pseudonym on another line

A model match beginning with a pipe and a space can consume table
syntax. Trimming it before pseudonym generation changed 143 fakes at
unchanged ranges on a [targeted repeat suite](crossing/score.csv).
The same person tokens can generate the same initial fake for different
punctuated strings. Removing punctuation changes which generated names
are available to later spans under the collision retry rule.

A document-wide check for competing spellings eliminated the observed
fixed-range changes. In [61 of 64 paired edits](crossing/edits.csv),
adding a repeated name after a colon on line two then changed the
previously stable output on line one. Restoring punctuation during
output assembly preserved the original fakes and added no first-line
changes. It also left the same personal text exposed. The [study](crossing/README.md)
discusses the cost of showing a shorter source range than the one
used to generate the fake. These follow-ups were designed after
observing the failures and need independent evaluation.

## Restoring punctuation can break Keep without changing a single fake

The [independent separator study](separator-validation/README.md)
restored a separator and whitespace after generating each pseudonym.
In a colored log, the detector matched `: Idra`. Restoring the colon
and space caused the UI to send `Idra` to Keep. The replacement stayed
visible after the scan, even with `Idra` in the Kept list. Both desktop
views reproduced the error. The resolver can protect an exact candidate
before merging spans. A shorter highlight need not be such a candidate.

Across two synthetic panels, 876 of 883 previously effective Keep
requests failed. Sending the original text to the candidate worked in
all 883 cases. Retrospectively, the seven successes on the shorter
text were exactly the seven cases with a raw prediction at those
bounds. In a [controlled replay](../../tests/separator-validation.test.ts),
adding an exact prediction for `Idra` alongside `: Idra` left both
initial scrub results identical and changed Keep from failure to
success. A constructed repeat also showed
that identical displayed text can hide two different generation inputs
in one document.

The earlier development suites measured zero marked units released.
Adding inverted names and private display aliases yielded losses in 89
of 18,432 renderings, all punctuation and spaces. No new letter or digit
was exposed. Treating every separator inside a display identity as
private is a policy choice. Even on the 794 external restorations,
all 794 shortened Keep requests failed. The [methods](separator-validation/methods.md)
give the scope and reproduction commands. Repeated renderings of 48
layouts do not estimate the error rate on user documents.

## Changing the benchmark machine can change detection quality

The [worker pilot](worker-pilot/README.md) held code, verified model
artifacts, native ONNX Runtime and Node versions, thresholds, thread
budget and inputs fixed across macOS arm64 and Linux x64. On 60 public
examples, all eleven learned models differed in their score sequence
hashes. Four also differed in raw ranges and final results. The M1 Pro
reproduced the archived model-only ranges for every adapter. GLiNER
Multi PII had the largest observed change, with 68 of 81 mentions
fully covered on the Mac and 47 on the Ryzen. The rules baseline agreed.

A different worker budget on the Ryzen reproduced all twelve sets of
ranges and outputs. The Privacy Filter score sequence changed. On the
separate 9,001-document preparation, Nym Small yielded identical final
output hashes on each split, while the GLiNER, union and cascade tracks
differed. No aggregate comparison establishes which machine was more
accurate beyond these fixtures or isolates the cause. The sample is
small and previously seen.

When changing hardware between editions, rerun the previous engine
on the new machine. Keep caches machine-local even when model and
corpus digests match. The [reproduction steps](worker.md) and
[proposed comparison](benchmark-refresh.md) separate this check
from testing an updated engine. Comparing input tensors and a second
backend could narrow the source of the disagreement.

## The representation of an integer weight can change redaction

In the [edition 2 runtime study](edition2/README.md), identical inputs
to native ONNX produced different logits on Linux x64 and macOS arm64
for all four models selected from the worker pilot. Changing native
thread counts did nothing. Single-threaded WebAssembly in Node gave
identical logits across the two machines on those 60 cases.

For GLiNER Multi PII on the Ryzen 9 5950X, adding 128 to signed matrix
weights and their zero points preserves the centered integers but raised
full coverage from 47 to 66 of 81 mentions. A separate integer graph
gave exactly the result predicted by pairwise saturation on the same
host. The M1 Pro kept 68 fully covered in both encodings. Multilang
kept the same accepted scores and outputs within each machine under
the same intervention. Graph optimizations can change with encoding.
The arithmetic control demonstrates a failure mode without identifying
the instruction used in a real model. Check actual intermediate values
before attributing the residual differences to a particular kernel.

For a reproducible benchmark, include a backend-dependent arithmetic
control, preserve the original files for historical comparisons and
check literal output even if coverage totals agree. These probes are
on previously seen examples and cannot rank the shipping apps.

## A machine change reversed the apparent direction of an engine change

On the December 17 set, GLiNER Multi PII went from 598 of 810 marked
mentions fully covered in the M1 Pro archive to 486 with the current
engine on an AMD Ryzen 9 5950X. The [paired rerun](edition2/bridge.md)
gave the opposite direction within each machine. Ryzen went from
440 to 486 and the Mac went from 598 to 646. The old Mac engine
reproduced every archived Multi PII proposal list and final range.
The two Ryzen engines had identical accepted model ranges and scores
for every adapter on both sets. Preserve a same-host baseline even
when model files and runtime versions match.

On the 1,920 older cases, Multi PII on Ryzen proposed nothing above
the historical cutoffs. Its final coverage matched rules alone. A
pipeline score can obscure a failed semantic contribution. Compare
proposal counts as well as output and report both cutoff policies.
These results come from public regression data, with no evidence of
transfer to new layouts or to shipping WebAssembly workers.

## Correcting arithmetic can still introduce whole misses

The [540-case follow-up](edition2/README.md#replication-on-the-remaining-540-documents)
excluded the diagnostic subset but shared its templates. On Ryzen,
unsigned Multi PII reduced whole misses from 264 to 128 and changed
16 of 162 controls instead of 71. A net reduction of 136 hides two
opposite transitions. Of the original whole misses, 187 gained some
coverage, while 51 other mentions became wholly exposed. The Mac
showed no output change. Compare both directions at matched source
positions even when an arithmetic control has a known correct answer.
Never infer model replacement safety from the arithmetic test alone.

## A stable full count concealed a reversal on whole misses

On the [independent plain panel](../evaluation/v2/README.md) the
original Nym Small adapter fully covered 134 of 139 unambiguous marks
before and after Leshy's resolver. Two partials became full. Two
previously full organizations became wholly exposed. GLiNER X-Small
recovered its two whole address misses but lost a previously covered
organization. The initial whole-miss comparison favored Nym zero to
two. After resolution it favored GLiNER one to two. Both pipelines
fully covered every clear personal name. The paired interval includes
a tie and omitting one family could erase the difference.

On the same 96 controls, 65 changed only under GLiNER, three under both
and none only under Nym. Count both directions of each transition and
preserve the entity mix. The control difference persisted in every
family and author omission. These native Ryzen integrations use frozen
historical cutoffs. The result cannot choose a shipping model.

## Similar full coverage hid radically different residual exposure under color

On the [same independent incidents](../evaluation/v2/README.md#when-the-presentation-changes),
native GLiNER X-Small fully covered 42 of 139 marks with whole-block
color and 41 with individually highlighted marks. Positive documents
with exposure numbered 71 and 72. Yet the whole-miss count changed
from five to 83. WebAssembly showed the same direction. Highlighting
individual targets and technical marks supplies annotation boundaries.
Treat it as a different diagnostic from coloring the whole message.
Record the distribution of exposed fragments even when the number
of affected documents hardly moves.

The historical Nym adapters could not align any colored input. A
[separate cursor check](edition2/independent/methods.md#supplemental-verification-on-the-worker)
located every first mismatch at an escape character. An all-adapter
intersection would have discarded both styled views entirely.
Report structural exclusions and failures before constructing a
shared subset, retain successful track-specific evidence and verify
the actual worker paths separately.

## Exact coverage can hide a change of identity type

In the [Ryzen application replay](../evaluation/v2/application.md),
the experimental Nym Small worker covered both occurrences of a
synthetic name in `a21` exactly. In the standalone record it replaced
both as a person and used the same fake. Embedded early in the
44-line log, the first edit had type `org` and the second `person`.
The user saw two unrelated replacements in a record about a duplicate.
A [fresh worker replay](edition2/application.md#checking-the-repeated-name-in-a21)
reproduced both output hashes. This was the only inconsistent group
of nine eligible in that view. Eligibility requires exact bounds at
every occurrence. Do not extrapolate to aliases or partial matches.
Record type and replacement agreement separately from coverage.
Vary the prefix and suffix independently to test whether a position
change alone is enough. We have no model-only trace for this case.

## The application ranking depended on the formats we required it to handle

On [139 clear mentions](../evaluation/v2/application-stability.csv)
in 96 previously scored synthetic incidents, desktop GLiNER X-Small
fully covered 133 in all three uncolored presentations. Experimental
Nym Small fully covered 129. Requiring full coverage in both colored
views as well gave 40 for GLiNER and 93 for Nym. Count each mention
once across the required set. The ranking depends on the set, and
highlighting values individually reveals annotation boundaries. These
are post hoc stress tests, with no usage weights. The archived Nym
adapter would have excluded both colored presentations entirely.

On plain text the desktop workers missed the same organization.
Nym exposed 14 additional identifying characters and changed 58 fewer
controls. Even identical alarm counts can hide different errors.
Between plain and whole-block color GLiNER changed 62 controls in
each view, with nine new alarms and nine cleared. Nym changed four in
each, with one new and one cleared. Reproduce from the
[paired changes](../evaluation/v2/application-pairs.csv) and retain
both directions when comparing future pipelines.

## Equal-width edits can reverse window reuse

The [Edition 2 timings](../evaluation/v2/timing.md) on shakuras showed
a reversal within the same 96 edit scripts. On the first revision,
`TRACE` to `DEBUG`, desktop GLiNER was faster on every sequence in
both passes. On the other four revisions experimental Nym was faster
every time. The median difference between paired requests was less
than 55% of the difference between the two marginal medians in both
passes. An aggregate speed ranking hides which edits benefit.

GLiNER splits text into overlapping windows by word count and caches
each window's text. Nym splits by token count and caches token IDs.
Its tokenizer represents `TRACE` with one token and `DEBUG` with two.
An edit can shift every downstream window in one pipeline while
leaving the other's later windows unchanged.

We tested this explanation on Voidray after inspecting the timings.
We ran the same window and cache code with empty GLiNER predictions
and zero Nym logits. Clearing both caches before each request caused
four GLiNER calls and four or five Nym calls per input. Under normal
reuse the first edit required one GLiNER call and four or five Nym
calls. The later change from padded `DEBUG` to padded `TRACE a`
required four GLiNER calls and one Nym call.

For a separate control we primed fresh caches with the `DEBUG` revision
of each log. We changed just those five characters, keeping the padding
and suffix byte-identical. Each row describes 96 independent cache
initializations on the same set of synthetic logs. Token counts exclude
the unchanged padding and special tokens.

| Replacement for `DEBUG` | Words | Nym tokens | GLiNER calls | Nym calls |
| ----------------------- | ----: | ---------: | -----------: | --------: |
| `ERROR`                 |     1 |          2 |            1 |         1 |
| `TRACE`                 |     1 |          1 |            1 |       4–5 |
| `A BUG`                 |     2 |          2 |            4 |         1 |
| `A DBG`                 |     2 |          3 |            4 |       4–5 |

The controls distinguish character width from segmentation. They
demonstrate changes in cache reuse. We did not measure the latency of
the four controls or isolate how much time each cache saved. Repeated
filler can itself permit reuse. Repeat with varied suffixes, other
positions and the caches disabled before generalizing to typical edits.
The [correctness checks](../evaluation/v2/application.md) found identical
responses with and without caching on the original scripts.

Run `node scripts/edition2/edit-windows.ts` with the verified Nym Small
assets to check the [counts](../evaluation/v2/edit-windows.csv). The
script prints the header tokens. No inference runtime is required.

## December 22 · An alarm ceiling can reverse a model ranking twice

On the [development folds](budgets/README.md) aligned GLiNER X-Small
went from 43 to 379 whole misses in 1,392 mentions when tightening
one score floor under a 10% training cap. Nym Small stayed at 145.
Per-label floors recovered much of the difference but exceeded the cap
on held-out cells in aggregate. The fitted per-label pipeline then
missed fewer mentions than Nym on both historical panels, entirely
because of individually highlighted values. On the [public replay](budgets/application.csv)
it lost even that comparison. On those 139 mentions the systems
fully covered 93 and 95, with only 68 in common. Recheck with a
predeclared tolerance for achieved alarms on fresh cases. These panels
were previously opened and the calibration set contained no addresses.

## December 22 · Changing the color command on a different value

Reordering the two parameters of bold magenta only around technical
terms changed coverage of 11/139 public mentions with aligned GLiNER
and 7/139 with Nym. The words, offsets and input dimensions stayed
fixed. Neither direction changed coverage when we kept the predictions
fixed. The [global swap](style-order/README.md) also exposed a second
path through repeated names when a proposal included command digits.
Reordering a command after the last visible character changed some
clean alarms but no sensitive masks at defaults. These highlighted
cases use known boundaries. Repeat on naturally emitted color sequences.

## December 22 · Two paths from runtime variation to an edit

In the [single-Mac runtime replay](runtime-flow/README.md), logits
differed on all 540 inputs for each of six adapters with identical
exports. For GLiNER Multi PII, one shared proposal's score alone
explained four export changes on a single control template. In four
other mention comparisons across two adapters the mask followed only
disjoint predictions. Blocking evidence from the other occurrence at
repeat discovery eliminated those differences. These targeted
interventions follow the measurements. Cross-machine replication
requires the same verified inputs and adapters.

## December 22 · Retaining evidence and retaining an edit are separate choices

In the [factorial replay](repeat-evidence/README.md), preserving
settled evidence and removing final replacements inside an annotated
technical region kept every original marked line in the GLiNER,
Newmean and Nym deletion-loss groups. Reinserting evidence alone
restored the marked line but edited the technical region again.
Removing overlapping settled evidence can also remove structural
evidence that survives deleting the original model prediction.
No pair of predictions exposed a position that survived both individual
deletions. The ordinary public examples showed no single-deletion
losses, with only three Nym opportunities. The stress cases require
an oracle for the technical region. Test any inferred boundaries
against actual surname references too.

## December 22 · A model prediction can carry information about a separate field

In the [dictionary observer](help-observer/README.md), an observer
who saw a program line before and after redaction recovered 33 of 132
matching GLiNER assignments and guessed incorrectly on four of 132
decoys. After blocking repeat evidence from the private field, six
pairs still distinguished the two inputs. In all six the guess followed
the source of the predictions when we swapped them across equal-length
names. The lines were selected to contain exactly one dictionary word.
The result describes this setup, not the risk of identifying a user.

## December 22 · Repeating the same surname conceals a coverage gap

Across [five constructions](help-observer/README.md#is-the-same-person-recognized-in-a-different-sentence)
with 64 surnames and two orders, GLiNER and Nym respectively missed
two and three matching references, but 117 and 420 distinct-person
references. Of the 420 Nym misses, 407 had no touching proposal.
GLiNER had a touching proposal for all 117, of which 116 were
timestamped speakers. Explicit surname ownership favored GLiNER
in the original question form but Nym across all five forms.
Deleting overlapping predictions restored many links while exposing
other people. Test authors and languages outside these short synthetic
English sentences before drawing a product conclusion.

## December 22 · Full coverage can come from the wrong kind of replacement

We [enumerated 32 orders](transfer/invoice.csv) of equivalent styling
parameters in one synthetic invoice selected after seeing the results.
Changing only the first event's command could turn a visible name on
the second line into a postal address. All twelve orders that covered
the name did so with an address or a combination of organization and
address. None used a person replacement. The name's coverage followed
the proposals touching it when we held the input fixed. An alternate
word lookup on the same scores gave 32 person replacements. It was
less stable on the [larger panel](style-order/README.md). Check types
as well as coverage when evaluating a coordinate repair.

## December 22 · Identical coverage can conceal damaged output

In [compact JSON emitted by jq and grep](transfer/terminal.md), swapping
the style parameters on the three keys changed no desktop GLiNER masks
among 139 mentions per program. It did change which outputs parsed.
For jq, eleven records started parsing and two stopped. Passing plain
JSON to the model and mapping proposals back to jq's colored text
recovered some coverage on all 98 whole misses in order A. It also
introduced 61 clean alarms, cleared one and left three invalid records.
Two more parsed with a key renamed from `retry` to `bridget`.
[Withholding the match on Retry Queue](transfer/record-example.json)
from repeat discovery restored that key without changing the message.
These records reuse the same 96 incidents and 96 controls. Compare
parsed keys and values separately on other serializers.

The [desktop worker](transfer/worker.json) preserved the style commands
in the colored grep records but damaged erase commands in 32 of 192
outputs in one order and 33 in the other. In a [private tmux pane](transfer/display.json)
the first letter of a fake could complete an unfinished command and
scroll the preceding line. This requires a terminal interpreting the
result. We tested one emulator, starting state and salt. Check intact
commands and what they do, including movement, when testing a repair.

## December 22 · The same evidence can protect a different spelling

On [48 deliberately constructed collisions](transfer/corrections.md),
deleting one proposal inside a technical line exposed a reference on
another line in 21 desktop trials across nine cases. No unrelated
control lost coverage. Of 347 possible Keep actions on exact technical
labels, 92 exposed an identical value as expected from the setting.
Eleven more exposed a different spelling in seven cases. Giving back
just the evidence from the selected occurrence at repeat discovery
[restored the entire other line](transfer/exchange.csv) in all eleven
while leaving the selected value visible. In [three of those trials](transfer/corrections.md#which-line-came-first)
the newly visible reference preceded the selection. Both desktop controls
reproduced the effect on two examples. A quotes-based automatic
exception improved 151 technical views but exposed covered characters
in 152 personal counterparts.

The [public benchmark](transfer/opportunities.csv) showed zero losses
in 103 technical Keep actions. None shared even one word or number
with a scored sensitive mention in the same document. Count opportunities
before interpreting a zero. Neither sample estimates the frequency of
collisions in user input.

## December 22 · A correction can be recorded without changing the selection

Of [1,333 possible Keep actions](transfer/review-public.csv) across
five renderings, 18 left at least one selected range covered. Sixteen
returned identical worker results. Both [Text and Table](transfer/review-controls.json)
listed these values as kept with unchanged output. All 18 lacked an
exact candidate when the engine first checked Keep. Seventeen had a
match after merging. [Protecting the selected ranges earlier](transfer/boundary.csv)
fixed the 18 but left all eleven losses on different spellings in the
stress test. Removing just the selected final group preserved the other edits
on these fixed documents. Test corrections across edits, including
what should happen to longer matches containing the selected text.

The [reproduction guide](transfer/README.md) covers the Node replays,
Electron, terminal checks and limits of these synthetic studies.

## December 22 · What changed after matching the available corrections

The GPT Pro review of `1cfea3a` identified an error in the original
comparison. We rechecked the [matched actions](transfer/corrections.md#matching-deletion-to-keep).
Neither order of the last-word `Kit Fox` example offered the full-label
Keep action. On 152 comparable joined and last-word trials, desktop
proposal deletion and Keep lost coverage on the same eleven references.
On 91 exact matches, they disagreed 83 times. Count unavailable actions
separately. Test whether the agreement persists with multiple competing
predictions for one technical label.

Two other retrospective checks concern the same synthetic inputs.
Pair [quoted selections](transfer/selectors.csv) by model, ID, spelling
and line order, then compare positive `localLost` in the two roles.
Every technical improvement had a private counterpart that lost coverage
(151 GLiNER, 103 Newmean, 138 Nym). Separately, filtering
[deletions](transfer/deletions.csv) for `gained > 0` yields four Newmean
trials from just two cases (`ui08` and `data14`). A smaller proposal set
can protect additional positions. Trace the downstream decisions before
attributing those gains to repeat discovery.

## December 22 · Changing both highlights can hide a loss

Compare `base`, `technical`, `sensitive` and `both` in the
[per-mention masks](style-order/crossed.csv) at default thresholds.
On desktop, all three new whole misses in the global swap had been
partial. Two were the same organization in `a23`. With the alternate
GLiNER lookup, two people and one organization (`a11`, `b20`, `c16`)
lost a total of 19 prefix positions when either set of highlights
changed alone. Changing both restored all 19. The review found this
interaction retrospectively. Test both backgrounds with fixed proposals
and fresh examples before inferring why it happens.

## December 25 · Linking two references can fail to identify either actor

In the [ticket experiment](linkage/README.md), two people performed
different actions. A failure and a follow-up each used a final word.
In 270 crossings from 39 layouts, Desktop covered every name and the
reader could parse all four fields. With the primary salt, comparing
the short strings linked 88/135 same-person pairs and 0/135 different
ones. Yet comparing a follow-up with the last word of the two displayed
full names identified its author's action in 0/270 trials. This extra
filter was chosen after seeing the results. One different salt produced
four wrong links, all on the same pair of distinct names in one layout.
Shared surnames made true and false links equally frequent by design.

The same reader on covered full names linked the public duty record
to the failure 158/273 times, with zero links on 273 decoys. Changing
only the duty record's salt removed those matches. If the follow-up
itself was public, the reader still linked 166/258 same-person pairs
within the incident. The release boundary and the information available
to the recipient matter. A limited reader's abstention does not establish
privacy. The [trial table](linkage/trials.csv) and [audit](linkage/audit.json)
separate cases, salts and assignments. Recompute with
`python3 -B scripts/studies/linkage/report.py docs/research/linkage`.

## December 25 · The same coverage and utility totals can hide a role switch

[Combining four lines](linkage/paired.md) preserved 258/262 correct
follow-up answers on the fully covered, readable full-name subset.
It also lost four answers and gained four. Every flip had identical
boundaries after accounting for the newline. In post-hoc replay,
exchanging just the final person and organization assignments
reproduced the other output in both directions in all eight cases.
In one case the queue agreed with the failure before appending, and
with the reply afterward. An output can preserve one real relationship
at the expense of another. These are five layouts, not eight independent
replications. The replay isolates generation, not the reason for the
classification changes.

## December 25 · A changed salt can preserve visible differences between people

On [the original two-word cases](linkage/appearance.md), the primary
vocabulary reader added no forced-choice advantage after rotating the
salt. Changing a single letter to trigger the Polish generator produced
74/84 correct decisions on the exact-person subset, ten abstentions
and no errors. With a fixed English locale it abstained on all 84.
The analogous German contrast was 67/86 versus zero. Word count and
uppercase cues survived a fixed locale where the experiment explicitly
preserved them across records. These are engineered contrasts in
synthetic text. Vary casing, name length and transliteration independently
between records before generalizing to how people share logs.

## December 25 · Reserving kept values introduces edit history

A [rules-only intervention](linkage/reservation.md) blocked all 1,043
selected original-spelling duplicates after Keep. After deleting the
public line, every output now differed from a fresh paste with the
same salt. The proposed rejection still consulted the retained Keep
list. Requiring the selected text to occur in the input reduced the
difference to one case. Alex remained a substring of Alexandre. A
whole-word check resolved it in a post-hoc replay. These are selected
synthetic cases across eight salts. There is no product change. Test
ordinary edits, fresh pastes and visibility of the selected word
separately before considering a different generation policy.

## December 25 · The population supplying the public names changes the result

Across eight salts, the [preselected name screen](linkage/collisions.md)
found 1–4 opportunities per 41,412 ordered authored first-word pairs,
zero per 46,440 full-name pairs and 3,162–3,175 per 10,109,220 pairs
from the English generator vocabulary. The worker reproduced every
selected duplicate after Keep and none on the neighboring controls.
Restoring the second value without regenerating the first would have
avoided every selected duplicate. A targeted screen can verify a
mechanism without establishing how often ordinary records trigger it.

## December 25 · Locally unique replacements can reverse a cross-document attribution

On salt 0, Wera and Ines each became Braxton in isolation. Together,
the first became Braxton in either order. The [directory experiment](linkage/order.md)
found that same reversal on all 66 selected authored collisions across
eight salts, with none on paired controls. The 204 first words had
only eight colliding unordered pairs on salt 0. Even so, 17.28% of the
possible 32-entry subsets contained at least one pair sharing a display
in separate releases. This is a group event under uniform sampling,
not the probability of a wrong answer about a specified person. None
of the 216 complete authored names shared a display on these salts.

## December 25 · Template damage can make a link harder to measure

The [open roster study](linkage/roster.md) reused 128 names in 72
follow-up formats. On 8,460 covered full-name queries, searching the
entire line recovered 1,019 correct links missed by the private template
parser. The surrounding text changed but the displayed person still
matched. All 8,101 successes required matching public and private salts
here. This is a recipient with labeled examples of earlier releases.

With short references, searching more broadly can also find someone
else's displayed name in a generated address or a replacement for a
program name. For directories of 32 on the first salt, the estimated
share correct among selections fell from 99.34% at 50% membership to
65.82% at 1% membership. Both are hypothetical priors on this finite
synthetic panel. Count absent operators and abstentions. Use the
[attribution records](linkage/provenance.csv) to distinguish a display
collision in the marked field from an incidental word elsewhere.

## December 25 · Enforcing uniqueness can turn abstentions into errors

In the [32-person directory replay](linkage/joint.md), presenting
short forms together converted 273 abstentions to 136 right and 137
wrong selections on salt 0. All changes came from the same two names,
in three groups. With full names all decisions stayed fixed. On another
salt an entry changed a third person's fake only when a second entry
was present. The first person's choice made the second take the third
person's usual display. Removing either earlier entry, or interrupting
either assignment in a Node replay, restored the third person's name.
Inserting the occupied display alone reproduced the effect. All four
selected triples followed this pattern. The evidence explains the
mechanism in these fields. It does not estimate its frequency elsewhere.

## December 25 · The directory effect transferred, including a different source of error

In a [second panel](linkage/transfer.md) using 1,024 other surnames,
combining the directory turned abstentions into both right and wrong
answers under all eight fresh salts. On the first salt 29 decisions
resolved a tie and one correct answer disappeared. The missing link
was Kathrada → Douglas. Douglas was also another original in the group,
so the generator excluded that candidate in either order. The
[interventions](linkage/transfer-audit.json) reproduced seven such cases
on two lines and reversed the change with Keep. The study used five
Node formats and a synthetic vocabulary. On full names, parsing the
same form before comparison raised correct choices from zero to 280
of 1,023 covered queries. Test what a recipient can actually parse.

## December 25 · Changing the reader reversed the apparent utility ranking

On [the same 407 full-name comparisons](linkage/demo/readers.md), a
template reader found the correct follow-up action 251 times on Desktop
and 346 times on the demo. Matching any two adjacent words instead
gave 253 and 215. Repeated technical phrases could qualify both
candidate lines. Discarding word pairs common to both lines gave
356 and 355, still with 31 discordant decisions. These readers all
abstained on the remaining questions on that subset. They were developed
sequentially. The last is a post-hoc diagnostic. The same choice of
reader performed poorly on short references. Treat the recipient,
format and prior knowledge as part of the task.

## December 25 · A closed choice hides failures that survive removing the names

With the reply author guaranteed to be one of two operators, the
reader that discarded common word pairs made no wrong choices on
358 commonly covered full-name queries. It assigned 29 of 179
[unrelated replies](linkage/demo/outsiders.md) to one operator on
each pipeline. The same selections survived deleting the operators'
and reply author's names and every edit touching them. Eight layouts
accounted for each pipeline's 29 cases. In one synthetic log, moving
the actor field before the message in the released reply changed which
wrong operator the reader selected. That intervention tested the
reader alone. Include a third person and a context-only control when
scoring whether an export preserves who did what.

Even the direction of a small comparison depends on what gets one
vote. On the 358 covered questions, the demo answered three more
correctly than Desktop with this reader. [Weighting the 50 contributing
layouts equally](linkage/demo/outsiders.md#does-each-layout-tell-the-same-story)
gave Desktop a lead of one twelfth of a percentage point. The other
two readers retained their opposite rankings. Treat the third as a
near tie. These layouts share a prompt and a slot structure.

## December 25 · Similar error totals can point to different people

Desktop and the demo produced identical [public directories](linkage/demo/README.md)
across five private formats and eight salts. On 29,616 commonly covered
short forms, giving the Desktop reader each of the 31 absent groups
produced 6,557 wrong selections. Rotating only the public salt gave
6,537. Only five selections kept the same query, directory and wrong
actor. The [rotation analysis](linkage/demo/rotation.md) uses repeated
comparisons on 1,024 synthetic operators. It matters which person an
answer points to, even when comparing two policies with similar totals.
Record actor-level transitions and many absent controls. One adjacent
group missed both the hyphenated-name example and the example where
a replacement for `retry` supplied the apparent match.

## December 25 · A third operator can inherit the cost of a collision

Review of the new directory vocabulary identified a [three-person
case](linkage/transfer.md#a-third-operator-changes-without-sharing-the-original-collision).
Yost and Osei each became Ora in separate exports. When Yost took
Ora first, Osei took Nichole, the name a recipient had seen for Hahn.
Hahn became Dawson. Removing either earlier operator restored Nichole
for Hahn. Reserving Nichole directly reproduced Dawson even with
Hahn alone. The reduced rules replay matched the original Desktop
cards and both directory orders. The intervention was selected after
review and tests a mechanism, not a population rate.

The [stricter directory check](linkage/joint.md) also retained 117 new
correct and 117 new wrong choices on readable exact field matches.
Those 234 choices share a single pair of names. Report distinct pairs,
layouts and decisions separately. Run `python3 -B scripts/studies/linkage/verify.py`
for the archived checks. The [reproduction steps](linkage/transfer.md#reproduction)
include the generator intervention.

## December 26 · Reversing a directory redirected 56 messages about one operator

The [directory replay](linkage/joint.md#a-third-name-changes) connected
the three-person assignment change to a reader's actual choices. On
salt 6, group 16, reversing the directory switched 56 of 60 covered
messages about Lenčar to Vellard. Four searches still abstained.
The reader saw the same messages both times. This is one operator
across many layouts. The messages give no estimate of the number of
people affected in real deployments.

Two other checks from manuscript review illustrate the same counting
problem. In the [new vocabulary](linkage/transfer.md), seven tied pairs
spanned six groups. A seventh group changed for a different reason.
In the [spelling comparison](linkage/README.md#the-case-where-the-two-questions-diverge),
the four false links on the second salt were four variations of one
payroll example. Run `python3 -B scripts/studies/linkage/verify.py`
to recover these results from the archived decisions.
