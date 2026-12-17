# Local PII detection on debugging data, edition 1

On December 17, 2026 we ran eleven local models and a rules-only baseline
against the Leshy engine at `87e68dee19d9a07be529cf9d8021a0f9fbf768d8`.
The [article](../../../website/src/pages/benchmarks.astro) explains what the
results mean for Leshy. The [December 16 study](../README.md) used an older
engine. Keep its figures separate.

## Reproduce the run

Use the checkout containing this edition, including the benchmark code. The
engine revision above predates the harness. From the repository root with
Node 24.18.0, run these commands.

```sh
npm ci
npm run benchmark:v1:fetch
npm run benchmark:v1
diff docs/evaluation/v1/scores.csv .benchmark/v1/scores.csv
diff docs/evaluation/v1/calibration.csv .benchmark/v1/calibration.csv
```

The [fetcher](../../../scripts/benchmark/v1/fetch.ts) checks [SHA-256 hashes](models.sha256)
for both new and cached files. The [registry](../../../scripts/benchmark/v1/models.ts)
pins the model repositories, revisions and file variants. Allow about 2.6 GB
for the files. The fetcher stores GLiNER X-Small under `public/models` and the
other models under `.benchmark`. Only the desktop model and the separate
Newmean Small demo model enter their respective builds.

After fetching, the [runner](../../../scripts/benchmark/v1/run.ts) works offline.
Each backend runs in a fresh process. To repeat one, run
`node scripts/benchmark/v1/run.ts nym-small`. To regenerate the four exports
after all runs, use `node scripts/benchmark/v1/export.ts`. This checks the
corpus digests and replays every saved prediction through the scorer. Outputs
go to `.benchmark/v1/` so rerunning cannot overwrite this edition.

- [scores.csv](scores.csv) contains totals and slices by locale, format and entity.
- [calibration.csv](calibration.csv) lists every cutoff, best first.
- [shipped.csv](shipped.csv) checks the fresh set with the desktop and demo defaults using the [shipping settings runner](../../../scripts/benchmark/v1/shipped.ts). The full, partial and missed counts agree with the calibrated runs, but some replacement boundaries differ.
- [runtime.csv](runtime.csv) contains the selected cutoff, size, timing, memory and output checks.
- [predictions.jsonl.gz](predictions.jsonl.gz) contains one synthetic input per line after decompression. Identify it by `(split, id)`. Each model has lists of `[start, end, type]` triples per track. Only the synthetic corpus, annotations and predicted source ranges are included. No replacement map is saved.

## Data and parameters

The [new set](../../../scripts/benchmark/v1/debug.ts) uses 20 templates, ten
variations per template in each of three locales, and Faker 10.5.0 starting
at seed 30000. The 600 distinct inputs contain 420 personal names, 210 organizations
and 180 postal addresses, counting repeats separately. Six templates have no
marked values (180 documents). Templates cover structured and broken inputs,
including escaped JSON, multilingual messages, XML, SQL-like text, a diff,
HTTP headers and multi-line traces. Some inputs are intentionally incomplete
or may contain unescaped punctuation. English technical syntax occurs in all
locales. Locale denotes the Faker data and localized phrases.

The [earlier generator](../../../scripts/benchmark/corpus.ts) supplies the
480 calibration and 1,920 original documents. SHA-256 of UTF-8 JSON.stringify
for each array follows below.

```text
calibration  1e3e217bef61dfc601354f6296de3969f191dc2f5d442590ab89208aef4c7bb0
fresh        c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244
original     930d680991c12f7153631fc381293cde3bb865e6fc97590a86c2644ecb662633
```

We chose a single minimum span score per model on calibration, from 0.15
through 0.85 in steps of 0.10. We maximized model-only character F2,
`5 * covered / (4 * sensitive + covered + excess)`, breaking ties toward
the lower cutoff. This weights recall more heavily than precision. Emails
and IPs in calibration count as sensitive even though we request only people,
organizations and addresses. Calibration and evaluation share vocabulary.
The rules-only row has no model predictions or meaningful cutoff.

The `track` column distinguishes three runs.

- `alone` scores the calibrated adapter's predictions on the new set.
- `pipeline` passes those same spans to Leshy with the default resolver,
  including the existing checks for isolated weak predictions. It scores
  source ranges from the generated replacements. The rules baseline supplies
  no model spans. Calibration changes the input cutoff, so these rows can
  differ from the shipping configuration.
- `legacy` reruns the original corpus with the current engine. As in the
  earlier study, GLiNER uses 0.35 for people and organizations and 0.25
  for addresses. Classifiers have no additional score cutoff. This is the
  source for the demo and desktop figures on the homepage. Leshy's rules
  were refined using this corpus, so it is a regression check.

## Model adapters

The [adapters](../../../scripts/benchmark/v1/inference.ts) use ONNX directly.
GLiNER uses Leshy's existing span engine. Newmean uses the demo's tokenizer
alignment and BIO decoding. BalticML takes the first subtoken per word or
punctuation unit, including preceding whitespace when encoding. Nym uses its
int8 tokenizer vocabulary. Multilang uses Unigram alignment. Both map name and
postal components to Leshy types, then join consecutive predictions of the
same type separated only by whitespace. BIO models use the highest logit per
token and the lowest selected probability in a span. OpenAI Privacy Filter
uses the [constrained BIOES decoder](../../../scripts/benchmark/v1/privacy.ts)
with the pinned default zero transition biases. Byte-level tokens are mapped
back to source offsets. All inputs fit one window. The classifier adapter
rejects inputs over 256 tokens.

These measurements compare local integrations. We did not establish exact
parity with each vendor's preprocessing, SDK, postprocessing or training
taxonomy. BalticML, Multilang and Privacy Filter have no organization class.
[Multilang](https://huggingface.co/onnx-community/multilang-pii-ner-ONNX)
and [GLiNER Multi PII](https://huggingface.co/urchade/gliner_multi_pii-v1)
do not list Polish. See the language and entity rows before comparing totals.

## Interpreting the files

The [scorer](../../../scripts/benchmark/score.ts) uses half-open source
offsets in UTF-16 code units. Full, partial and missed count annotated
occurrences covered completely, partly or not at all by the union of spans.
Exact requires one span with the right boundaries and type. Exposed and
excess count uncovered sensitive and covered unmarked characters respectively.
Leaking counts documents with any exposed character. False alarms count
negative documents with at least one prediction. Document and clean-text
metrics do not apply to entity rows, which use zeros as placeholders.

For the new pipeline run, `partialText` counts partial matches with a remaining
letter or digit, and `partialSeparators` counts the rest. `wholeInOutput`
counts marked occurrences whose complete literal appears anywhere in the
generated text, including repeats. This check can count coincidental matches
and cannot detect every identifying fragment. Inspect the result before sharing.

Timings are one local pass on an Apple M1 Pro, macOS arm64, Node 24.18.0,
onnxruntime-node 1.27.0 and @huggingface/tokenizers 0.1.3. Load measures
initialization from local disk, excluding module imports. After calibration,
the timed region covers inference, filtering, resolution and generation.
We use nearest-rank percentiles and divide total input code units by total
timed seconds. Peak RSS includes the Node process, runtime, corpus and model
through the new set. File sizes include downloaded configuration and tokenizer
files, excluding shared libraries. Background load, caches and hardware affect
timing and memory. Other development work ran on the same laptop during this pass, so treat small differences with caution. Repeated templates make observations correlated. The
results cannot estimate real-world failure rates or multi-window performance.
