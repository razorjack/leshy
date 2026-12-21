# Local model comparison

See [edition 2 session 1](v2/README.md) for the independent incident
results on Ryzen and the [historical rerun](../research/edition2/bridge.md)
for changes on the same machine. The comparison below is the original
four-model study.

See [edition 1](v1/README.md) for the later eleven-model study, new debugging
examples and a rerun of this corpus on the updated engine. For new detection
experiments, use the separate [hill-climbing harness](climbing.md).

On December 16, 2026, GLiNER X-Small gave Leshy the highest full coverage of
the four models tested. It left 1,547 sensitive characters exposed, compared
with 4,416 for Newmean Large. Newmean Large used about a tenth of the disk
space and replaced much less unrelated text. Leshy kept GLiNER because a
missed value can disclose personal information.

These figures describe the pipeline at `076bf4e` on short synthetic documents.
The [release review](release-audit.md) measured later changes to the rules and
resolver. Neither study predicts whether a particular paste is safe to share.

## What the numbers mean

The [corpus](../../scripts/benchmark/corpus.ts) contains 1,920 documents across
16 formats in English, Polish and German. Of these, 1,560 contain a total of
2,760 marked occurrences. The other 360 contain no marked data. Every backend
used the same rules, packs, resolver and generators. Only inference changed.

The [scorer](../../scripts/benchmark/score.ts) combines the original source
ranges of all replacements. Lengths count UTF-16 code units, including spaces
and punctuation.

- **Full**, **partial** and **missed** mean all, some or none of an occurrence
  was covered. **Exact** requires a single replacement with the same type and
  boundaries. A wrong type can still get full coverage.
- **Exposed** counts sensitive characters left uncovered out of 50,355.
  **Excess** counts other characters replaced out of 87,590. Character precision
  is the sensitive share of all replaced characters.
- A document **leaks** if any sensitive character remains uncovered. A **false
  alarm** is a negative document with at least one replacement.

Source coverage alone can't tell whether a fake repeats the original, makes
sense in context or preserves valid syntax. The [release probes](release-audit.md#run-the-regression-checks)
inspect the generated text too.

## Results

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

### Full coverage by entity and locale

| Backend        | Person / 1,680 | Organization / 360 | Address / 360 | English / 920 | Polish / 920 | German / 920 |
| -------------- | -------------: | -----------------: | ------------: | ------------: | -----------: | -----------: |
| GLiNER X-Small |          1,672 |                265 |           235 |           854 |          830 |          848 |
| Newmean Large  |          1,629 |                213 |           259 |           801 |          817 |          843 |
| BalticML       |          1,578 |                201 |           309 |           780 |          829 |          839 |
| Newmean Small  |          1,538 |                197 |           256 |           777 |          789 |          785 |
| Rules only     |            720 |                120 |           120 |           440 |          440 |          440 |

Every pipeline covered all 240 emails and 120 IPv4 addresses. BalticML lacks an
organization class. Its organization count includes keyed fields and predictions
of other types. Organizations accounted for 2,765 of Newmean Large's 4,416
exposed characters.

The [full counts](scores.csv) break down each run by format, locale and entity.
Entity rows omit clean-text and document metrics because a document can contain
several entity types. The [website](../../website/src/data/evaluation.ts) now uses the rerun in edition 1.

### Where the models failed

GLiNER missed the speaker `Stella Ptak` in `pl-8-message` but labeled
`Agent: OK` as an organization. It left the postcode `33999` between a street
and city in `en-1-postal`. Of its 228 incomplete occurrences, 201 still exposed
at least one letter or digit.

Repeated templates explain much of the false alarm count. GLiNER changed all
120 metadata controls and 82 of 120 label controls. One example was `Cache hit`
in `en-0-metadata`. All backends left the 120 negative stack traces alone.

In `en-0-exception`, Newmean Large found the person but missed the entire
company `Schneider, Dicki and Bergnaum-Kihn`. Newmean Small missed the speaker
in `en-0-message`. BalticML omitted the postcode in `en-0-postal` and labeled
`INFO` as a person.

On the separate [handwritten fixtures](../../tests/fixtures/samples.ts), GLiNER
and both Newmean models covered all 33 expected matches. BalticML missed
`Acme Sp. z o.o.`. Rules alone covered 26 fully and one partially, and missed
six. All backends preserved the marked values. The fixture evaluator checks the
first occurrence of each expected string. The benchmark scores every occurrence.

## Resolver changes and calibration

| Pipeline                     | Full / 2,760 | Full rate | Partial | Missed | Exposed / 50,355 | Excess / 87,590 |
| ---------------------------- | -----------: | --------: | ------: | -----: | ---------------: | --------------: |
| Original rules only          |        1,080 |    39.13% |      65 |  1,615 |           29,368 |              75 |
| Updated rules only           |        1,320 |    47.83% |      65 |  1,375 |           25,678 |              75 |
| Original GLiNER              |        1,918 |    69.49% |     242 |    600 |           10,713 |           4,179 |
| Updated GLiNER, uniform 0.35 |        2,511 |    90.98% |     241 |      8 |            1,995 |           4,179 |
| Updated GLiNER, calibrated   |        2,532 |    91.74% |     220 |      8 |            1,547 |           4,864 |

Before calibration, recognizing speakers and normalized repeats added 593 full
matches. The gains came from standalone chat (120), time-prefixed chat (120),
speakers in JSON messages (113) and two repeat formats (120 each). Those five
formats account for 600 documents. A workload with fewer transcripts and
repeated names may see a smaller improvement. The speaker exception at 0.85
came from a separate probe. See [resolution](../adr/0004-preserve-vs-redact.md).

The [calibration script](../../scripts/benchmark/calibrate.ts) tried 343
combinations of person, organization and address thresholds from 0.15 to
0.75 in increments of 0.10. It decoded each document once at 0.15, filtered
candidates by type and reran resolution for each combination. The decoder
considers higher scores first.

Eligible settings could increase neither exposure nor false alarms over the
uniform 0.35 baseline. The script ranked them by most full matches, then least
exposure, least excess and most exact matches. The selected cutoffs were
**0.35 for people, 0.35 for organizations and 0.25 for addresses**.
[All calibration trials](calibration.csv) are available.

On calibration, full matches rose from 649 to 650, exposure fell from 262 to
244 and excess rose from 612 to 729. Both settings changed 25 of 90 clean
documents. On evaluation, lowering the address cutoff covered 21 more addresses
and exposed 448 fewer sensitive characters. It replaced 685 additional clean
characters and raised false alarms from 197 to 202. The [current defaults](../adr/0001-pii-detection.md#thresholds)
also account for isolated predictions.

## Method and limitations

Faker 10.5.0 generated 10 examples per locale and format for calibration
(480 documents, 690 occurrences) and 40 for evaluation. Seeds started at
10,000 and 20,000 respectively. The splits used different templates and
disjoint documents but shared vocabulary and format families. The locale
determined the Faker data and localized phrases. Some log labels and code
were English throughout.

Formats included JSON, Ruby, exceptions, logs, transcripts, support messages,
repeats, prose, postal addresses, SQL, neutral keys and three negative controls.
The generator recorded offsets while inserting each marked value. Repeated
wording makes the observations correlated. The set doesn't represent long
inputs, every country pack, unusual encodings or real-world frequencies.

### Model size and timing

| Backend                                                                | ONNX bytes | Total local bytes | Load ms | Median scrub ms | p95 scrub ms |
| ---------------------------------------------------------------------- | ---------: | ----------------: | ------: | --------------: | -----------: |
| [GLiNER X-Small](https://huggingface.co/knowledgator/gliner-x-small)   |  172716978 |         189071630 |  471.60 |           7.375 |       11.609 |
| [Newmean Large](https://huggingface.co/newmean-ai/pii-large)           |   15492704 |          18049201 |   72.51 |           3.508 |        5.264 |
| [Newmean Small](https://huggingface.co/newmean-ai/pii-small)           |    7112241 |           9668832 |   62.05 |           2.457 |        3.768 |
| [BalticML](https://huggingface.co/balticml/mmbert-small-pii-redaction) |   36187032 |          37850584 |  199.78 |           6.369 |        9.001 |
| Rules only                                                             |          0 |                 0 |    0.03 |           0.028 |        0.409 |

Totals include tokenizer and configuration files and exclude shared runtimes.
[Model revisions](../../scripts/benchmark/models.ts) select Newmean Large Q4E,
Small Q4 and BalticML quantized ONNX. [Checksums](models.sha256) identify the
exact files for all four models.

Each backend ran in a separate process on an Apple M1 Pro with Node 24.18.0
arm64, `onnxruntime-node` 1.27.0 and `@huggingface/tokenizers` 0.1.3. Load
measures initialization from disk. After one warmup, timers covered inference
and generation, excluding corpus creation, scoring and writes. The table uses
nearest-rank percentiles from the second pass. Both passes produced identical
quality counts. Browser inference, memory and download time were outside the test.

The [classifier adapters](../../scripts/benchmark/classifier.ts) used ONNX
directly. Newmean used its Unigram tokenizer with source alignment checks.
BalticML encoded words and punctuation separately with preceding whitespace
and used the first subtoken's prediction. Parity with BalticML's reference
implementation remains unverified. Every example fit one 256-token window.
The adapters reject longer inputs.

Both adapters selected the highest-logit BIO tag, joined contiguous inside
tags of the same type and used the lowest selected probability as the span
score. Only person (including `PERSON_L2`), organization and address labels
contributed. The speaker rule used the same 0.85 threshold across models even
though their scores may differ in calibration. The comparison didn't tune
the smaller models separately or test vendor SDKs.

## Reproduce

Follow the [root setup](../../README.md#run-locally). To measure just the current
default, run `npm run benchmark`. For the full comparison, fetch the extra
models (about 66 MB in `.benchmark/`) and run each backend separately.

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

After the downloads, the runs work offline. Each backend replaces its aggregate
JSON and per-document JSONL files under `.benchmark/`. Calibration writes
`.benchmark/calibration.json`. The evaluation corpus serialized as JSON had
SHA-256 `930d680991c12f7153631fc381293cde3bb865e6fc97590a86c2644ecb662633`.

Use `2808f57` for `old-rules` and `old-gliner`, `40f6850` for `untuned` and
`076bf4e` for the calibrated comparison. Commit `2c2cc99` added the fixture
comparison after timing. Running at a later revision also measures subsequent
detector changes.
