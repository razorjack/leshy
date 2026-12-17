# ADR-0001 · Detecting sensitive text locally

Accepted on 2026-07-05. The December 2026 evaluations refined the thresholds.

## Decision

Combine structural checks, field names and a local named-entity model. Each
source produces [spans](../../src/core/types.ts) over the original text.
[ADR-0004](0004-preserve-vs-redact.md) defines how to reconcile them.

A payment card has a checkable format. A city often has only a field name.
A name in an exception message may have neither. Using separate sources lets
a checksum override an ambiguous label and keeps field detection available
when the model is disabled. A semantic detector can also declare keys.
For example, `full_name` still identifies a person in rules-only mode.

## Model choice

[GLiNER X-Small](https://huggingface.co/knowledgator/gliner-x-small) scores
candidate spans against labels supplied at inference time. This lets us ask for
`address` separately from `location` and add labels without retraining. The
quantized mT5 model has 172.7 MB of weights, about 189 MB with the tokenizer.

The initial comparison included seven targets in free text without field hints.
At 0.3, X-Small found all seven, two in fragments. `gliner-multi-pii` found two.
At 0.1 the latter found three fully and one partially. X-Small also marked
field names and timestamps, so the resolver filters model output before merging.
The later [four-model comparison](../evaluation/README.md) found that X-Small
left the fewest sensitive characters exposed, but often changed unrelated text.

The [registry](../../src/core/detect/semantic/models.ts) retains `gliner-multi-pii`
as an alternative. Fetch it with `npm run models:fetch -- gliner-multi-pii`
and set `semantic.model` to that ID to try it. The application never switches
models automatically. Newmean Large and BalticML remain benchmark-only.

The optional [website demo](../website.md#browser-demo) uses Newmean Small Q4
to limit the download. Its [classifier](../../src/core/detect/semantic/classifier.ts)
shares token alignment and BIO decoding with the benchmark. It reads up to
254 content tokens per window plus two boundary tokens. Windows overlap by
64 tokens. The decoder takes each half of the overlap from the window that
gives it more context, then joins predictions across windows. The demo shows
the coverage difference because the smaller model misses more sensitive values.

## Thresholds

[`detectSemantic`](../../src/core/detect/semantic/detect.ts) requests all enabled
labels together at the lowest configured cutoff, then filters each prediction
using its detector's cutoff. Both `location` and `address` belong to the
`address` detector.

| Detector  | Initial cutoff | Minimum score to stand alone after merging |
| --------- | -------------: | -----------------------------------------: |
| `person`  |           0.35 |                                       0.35 |
| `org`     |           0.35 |                                       0.50 |
| `address` |           0.25 |                                       0.40 |

The lower initial cutoff lets weak fragments complete a name or address.
An isolated weak prediction often denotes code or a log label. The
[release review](../evaluation/release-audit.md) measured that distinction.

In [configuration](../../src/core/config.ts), `semantic.threshold` replaces
the model defaults. A detector's own `threshold` takes precedence over that
fallback, and `semantic.thresholds` by detector ID takes precedence over both.
Setting a global cutoff disables the extra default checks for isolated predictions.
A per-ID override disables that check for the specified detector only.

## Inference code

The [vendored span engine](../../src/core/detect/semantic/gliner/types.ts)
derives from `@lmoe/gliner-onnx` 0.1.0 (MIT) and Knowledgator/GLiNER.js
(Apache-2.0). Injecting the ONNX session and tensor factory lets the worker and
Node tests share preprocessing and decoding. The splitter recognizes Unicode
letters so `Marszałkowska` stays together. The tokenizer supplies word IDs
without special tokens. The model selects the prefix token because mDeBERTa
uses CLS and mT5 doesn't. See [ADR-0006](0006-stack-toolchain.md) for runtime
selection and startup checks.
