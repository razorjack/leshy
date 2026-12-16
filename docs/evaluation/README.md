# Local PII detection evaluation, 2026-12-16

Keep GLiNER X-Small as the default. With the new resolver and calibrated cutoffs,
Leshy fully covered 2,532 of 2,760 sensitive occurrences (91.74%). It missed 8
entirely and covered 220 only partially. Newmean Large was the strongest smaller
candidate on full coverage. Its 18 MB of local files and lower over-redaction make
it attractive, but it left 4,416 sensitive characters exposed compared with 1,547
for GLiNER. Organizations account for 2,765 of those 4,416 characters.

These are scores for Leshy on short synthetic debugging examples. They do not
estimate the probability that a real paste is safe to share. Review the output.

## What changed

| Pipeline                     | Full / 2,760 | Full rate | Partial | Missed | Exposed / 50,355 | Excess / 87,590 |
| ---------------------------- | -----------: | --------: | ------: | -----: | ---------------: | --------------: |
| Original rules only          |        1,080 |    39.13% |      65 |  1,615 |           29,368 |              75 |
| Updated rules only           |        1,320 |    47.83% |      65 |  1,375 |           25,678 |              75 |
| Original GLiNER              |        1,918 |    69.49% |     242 |    600 |           10,713 |           4,179 |
| Updated GLiNER, uniform 0.35 |        2,511 |    90.98% |     241 |      8 |            1,995 |           4,179 |
| Updated GLiNER, calibrated   |        2,532 |    91.74% |     220 |      8 |            1,547 |           4,864 |

The 593 additional full matches before calibration all came from five formats.
Standalone and time-prefixed chat each gained 120, speakers in JSON messages
gained 113, and two repeat formats gained 120 each. Those formats deliberately
stress the reported defect. They account for 600 of the 1,920 documents, so a
workload with fewer transcripts and repeats should see a smaller improvement.

The old resolver discarded model predictions immediately before a colon as field
keys. A multi-word person followed by a colon and whitespace now survives at a
score of at least 0.85, or at the normal person cutoff immediately after a clock.
The 0.85 exception came from an exploratory speaker probe, separate from the
threshold sweep below. Single words, quoted keys and assignment syntax keep the
existing filter. The repeat pass now also recognizes full person names after NFC
normalization, lowercasing and collapsing horizontal spaces or tabs. It neither
removes accents nor joins lines. Single words, usernames and other types still
require exact matches. See [ADR-0004](../adr/0004-preserve-vs-redact.md).

## Comparison with identical rules

All backends used the updated resolver, country packs, key detection and generators.
The candidate adapters replace only the semantic detector. A rules-only row shows
how far the common code gets without inference.

| Backend        |  Full | Full rate | Partial | Missed | Exact type and extent | Documents with exposed PII / 1,560 |
| -------------- | ----: | --------: | ------: | -----: | --------------------: | ---------------------------------: |
| GLiNER X-Small | 2,532 |    91.74% |     220 |      8 |                 2,232 |                                228 |
| Newmean Large  | 2,461 |    89.17% |     166 |    133 |                 2,256 |                                288 |
| BalticML       | 2,448 |    88.70% |     255 |     57 |                 2,212 |                                312 |
| Newmean Small  | 2,351 |    85.18% |     203 |    206 |                 2,172 |                                384 |
| Rules only     | 1,320 |    47.83% |      65 |  1,375 |                 1,320 |                              1,080 |

| Backend        | Exposed PII | Exposed rate | Excess text replaced | Excess rate | Character precision | False alarms / 360 |
| -------------- | ----------: | -----------: | -------------------: | ----------: | ------------------: | -----------------: |
| GLiNER X-Small |       1,547 |        3.07% |                4,864 |       5.55% |              90.94% |                202 |
| Newmean Large  |       4,416 |        8.77% |                  755 |       0.86% |              98.38% |                 16 |
| BalticML       |       2,771 |        5.50% |                2,393 |       2.73% |              95.21% |                 93 |
| Newmean Small  |       5,660 |       11.24% |                1,136 |       1.30% |              97.52% |                104 |
| Rules only     |      25,678 |       50.99% |                   75 |       0.09% |              99.70% |                 15 |

### Full occurrences by entity and locale

| Backend        | Person / 1,680 | Organization / 360 | Address / 360 | English / 920 | Polish / 920 | German / 920 |
| -------------- | -------------: | -----------------: | ------------: | ------------: | -----------: | -----------: |
| GLiNER X-Small |          1,672 |                265 |           235 |           854 |          830 |          848 |
| Newmean Large  |          1,629 |                213 |           259 |           801 |          817 |          843 |
| BalticML       |          1,578 |                201 |           309 |           780 |          829 |          839 |
| Newmean Small  |          1,538 |                197 |           256 |           777 |          789 |          785 |
| Rules only     |            720 |                120 |           120 |           440 |          440 |          440 |

Every pipeline covered 240/240 emails and 120/120 IPv4 addresses. BalticML
has no organization class. Its organization coverage includes keyed companies
and names it labeled as another type. Full coverage measures how much original
text is replaced, even when the fake has the wrong type.

### Hand-written regression set

Across all 33 catch expectations in [the fixtures](../../tests/fixtures/samples.ts),
GLiNER and both Newmean models each covered 33. BalticML covered 32 and missed
`Acme Sp. z o.o.` in `exception-text`. Rules alone covered 26, partially covered
one and missed six. No backend violated a marked preserve expectation. The
fixture evaluator checks the first occurrence of each expected string. The larger
benchmark scores every occurrence. Only the production model also ran the full
`npm run spike` checks for output leaks, preserved values, idempotence and chunking.

### Errors worth inspecting

- In `pl-8-message`, GLiNER missed the speaker `Stella Ptak` and tagged
  `Agent: OK` as an organization. In `en-1-postal` it left `33999` exposed
  between a street and city. Of its 228 incomplete occurrences, 201 left at
  least one letter or digit outside replacement spans.
- GLiNER changed all 120 negative metadata lines and 82 of 120 label lines.
  For example, it replaced `Cache hit` in `en-0-metadata`. The false alarm count
  is sensitive to the repeated wording of these templates. None of the five
  pipelines touched the 120 negative stack traces.
- In `en-0-exception`, Newmean Large caught the person but missed the entire
  company `Schneider, Dicki and Bergnaum-Kihn`. Newmean Small missed the
  speaker in `en-0-message`. BalticML omitted the postcode in `en-0-postal`
  and labeled `INFO` as a person.

## Scoring and corpus

[The generator](../../scripts/benchmark/corpus.ts) uses Faker 10.5.0 with
per-document seeds starting at 10,000 for calibration and 20,000 for evaluation.
Each split covers three locales and 16 formats. Calibration has 10 examples per
locale and format (480 documents, 690 occurrences). Evaluation has 40 (1,920
documents, 2,760 occurrences). The splits use different templates and disjoint
documents. They share vocabulary and format families. The locale denotes the
Faker data and localized phrases. Some log labels and code are English throughout.

Formats include nested JSON, Ruby objects and hashes, Rails-style exceptions,
logs, transcripts, support messages, repeats, prose, postal addresses, SQL dumps,
neutral keys and three negative controls. Each annotated placeholder records
its offsets as the document is rendered. The scorer uses the union of original
source intervals from actual scrub replacements. All lengths are UTF-16 code
units, including whitespace and punctuation.

- **Full**, **partial** and **missed** mean all, some or none of the annotated
  occurrence is covered. Full rate divides full by all occurrences. **Exact**
  requires a single replacement with identical bounds and type.
- **Exposed** counts uncovered sensitive characters. **Excess** counts covered
  non-sensitive characters. Rates use the 50,355 sensitive and 87,590 non-sensitive
  characters respectively. Character precision divides covered sensitive characters
  by all covered characters.
- **Leaking** counts documents with any exposed character. **False alarms** count
  negative documents with at least one replacement. Neither is a span count.
- Coverage does not establish that the generated fake is realistic, that a fake
  never coincides with original text, or that a parser accepts the result. Short,
  repeated templates and generated names do not capture real-world prevalence,
  morphology, long inputs, uncommon encodings or every country pack. No real
  pasted content was collected. The corpus is too correlated to treat each
  occurrence as an independent trial.

[Exact counts](scores.csv) include every format, locale and entity for each run.
Entity rows omit document and clean-text metrics because those have no unique
entity owner. The three historical rows use `old-rules`, `old-gliner` and
`untuned` for the first, third and fourth pipelines in the change table.

## Threshold selection

We evaluated all 343 combinations of 0.15 through 0.75 in steps of 0.10 for
person, organization and address on the calibration split. We decoded GLiNER
once per document at 0.15, filtered predictions by type, and ran detection and
resolution for every combination. The decoder ranks candidates by descending
score before the per-detector filter. No candidate below the minimum cutoff can
displace a higher-scoring candidate.

An initial constraint on excess text and negative false alarms favored
0.45/0.55/0.25, but exposed 273 sensitive characters against 262 at uniform 0.35.
To follow the recall-first policy, we instead required no increase in exposed
characters or negative false alarms on calibration. Among eligible combinations
we maximized full coverage, then minimized exposure and excess text, then
maximized exact matches. [All trials](calibration.csv) are included.

The selected person/org/address cutoffs were **0.35/0.35/0.25**. Calibration
full coverage rose from 649 to 650, exposure fell from 262 to 244 and excess
rose from 612 to 729. Both settings changed 25 of 90 clean documents. On the
evaluation split the lower address threshold covered 21 more addresses, left
448 fewer sensitive characters exposed and replaced 685 additional clean
characters. Negative false alarms rose from 197 to 202.

Only GLiNER X-Small uses these defaults. In `leshy.config.ts`, an explicit
`semantic.threshold` replaces the model defaults. A detector's own threshold
overrides that fallback. `semantic.thresholds` overrides individual detector
IDs, including both location and address labels through the `address` detector.

```ts
export default defineConfig({
  semantic: { thresholds: { person: 0.35, org: 0.35, address: 0.25 } },
});
```

## Model files and runtime

| Backend                                                                | ONNX bytes | Total local bytes | Load ms | Median scrub ms | p95 scrub ms |
| ---------------------------------------------------------------------- | ---------: | ----------------: | ------: | --------------: | -----------: |
| [GLiNER X-Small](https://huggingface.co/knowledgator/gliner-x-small)   |  172716978 |         189071630 |  471.60 |           7.375 |       11.609 |
| [Newmean Large](https://huggingface.co/newmean-ai/pii-large)           |   15492704 |          18049201 |   72.51 |           3.508 |        5.264 |
| [Newmean Small](https://huggingface.co/newmean-ai/pii-small)           |    7112241 |           9668832 |   62.05 |           2.457 |        3.768 |
| [BalticML](https://huggingface.co/balticml/mmbert-small-pii-redaction) |   36187032 |          37850584 |  199.78 |           6.369 |        9.001 |
| Rules only                                                             |          0 |                 0 |    0.03 |           0.028 |        0.409 |

Totals include tokenizer and configuration files and exclude shared application
code and runtimes. [Revision pins](../../scripts/benchmark/models.ts) select
Newmean Large Q4E, Small Q4 and BalticML quantized ONNX. GLiNER used the
existing local quantized files. [SHA-256 hashes](models.sha256) identify all
files, including GLiNER whose normal fetch script follows upstream main.

Measurements used an Apple M1 Pro, arm64, Node 24.18.0, onnxruntime-node 1.27.0
and @huggingface/tokenizers 0.1.3. Each backend ran sequentially in a fresh
process. Load is elapsed backend initialization from local disk, excluding
process startup. After one warmup, timers surrounded each scrub, including
inference and generation, excluding corpus creation, scoring and file writes.
The table reports the second pass with nearest-rank percentiles. Both passes
gave identical quality counts for each final backend. Timing varies with
system load and cache state. Browser WASM, WebGPU, memory and download latency
were outside this experiment.

[The adapters](../../scripts/benchmark/classifier.ts) run ONNX directly.
Newmean uses the supplied Unigram tokenizer and checks each piece against the
source. BalticML encodes words and punctuation separately with preceding
whitespace and uses the first subtoken's prediction. We could not retrieve
BalticML's reference implementation to verify exact parity. All examples fit a
single 256-token classifier window. Longer inputs cause an error rather than
silent truncation. Both adapters take the highest-logit BIO tag, join contiguous
inside tags of the same type and use the minimum selected probability as the span
score. They map person (including PERSON_L2), organization and address to
Leshy detectors. Other tags do not contribute. The 0.85 speaker rule uses
these scores too, although classifier probabilities and GLiNER scores need not
be calibrated alike. These results apply to the tested integrations. Vendor
SDKs, their postprocessing and separate tuning of the smaller models were not
evaluated.

## Reproduce

From the repository root with the pinned Node version, install dependencies
and fetch GLiNER as described in the [README](../../README.md). Only the
optional benchmark fetch downloads the three smaller candidates, about 66 MB
combined under ignored `.benchmark/`. They are outside the web and desktop bundles.

```sh
npm run benchmark:fetch
shasum -a 256 -c docs/evaluation/models.sha256
npm run benchmark:calibrate
npm run benchmark -- rules
npm run benchmark -- gliner-x-small
npm run benchmark -- pii-large
npm run benchmark -- pii-small
npm run benchmark -- baltic
npm run spike
```

After fetching, evaluation runs offline. Each backend writes aggregate JSON and
a JSONL file with the synthetic inputs, annotations, predictions and scores in
`.benchmark/`. Reruns replace files for the same backend. Calibration writes
`.benchmark/calibration.json`. The SHA-256 of the JSON-serialized evaluation
corpus is `930d680991c12f7153631fc381293cde3bb865e6fc97590a86c2644ecb662633`.

To reproduce the original rules and GLiNER scores, run their benchmark commands
at commit `2808f57`. Use `40f6850` for the resolver with uniform thresholds and
`076bf4e` for calibrated detection. The later fixture comparison runs after
timing and does not change the synthetic corpus or the scoring algorithm.
