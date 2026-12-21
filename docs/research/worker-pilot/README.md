# The same local models on two research machines

**Keep benchmark scores and prediction caches tied to the machine
that produced them.** With identical worker code, verified model files,
inputs, Node and native ONNX Runtime versions, four of eleven models
produced different replacement results on the two hosts. This pilot
verified the [optional worker workflow](../worker.md). It was a
reproducibility check on previously published synthetic cases, with
no tuning, fresh evaluation or publication timings.

## Matching the December 17 inputs

The screen took the first example for each of 20 formats in each of
three locales. These 60 inputs include 81 marked occurrences and 18
clean controls. The [test](../../../tests/worker-results.test.ts)
checks the exact text, labels and order against the
[edition 1 archive](../../evaluation/v1/predictions.jsonl.gz). Both
machines ran two worker processes with two ONNX threads per process,
using the archived score cutoffs. The only active job for each model
was a single fresh process.

The [Apple M1 Pro run](arm64-screen.json) reproduced every archived
model-only range list in order. The [Ryzen 9 5950X run](x64-screen.json)
disagreed for GLiNER X-Small, BalticML, GLiNER Multi PII and Multilang.
The same four also differed in final output hashes. Every learned
model's score-sequence hash differed across hosts. When the ranges
differ, those sequences can contain different predictions. The rules
baseline matched exactly.

| GLiNER Multi PII after resolution | Full | Partial | Whole misses | Controls changed |
| --------------------------------- | ---: | ------: | -----------: | ---------------: |
| M1 Pro, macOS arm64               |   68 |       1 |           12 |           3 / 18 |
| Ryzen 9 5950X, Linux x64          |   47 |       6 |           28 |           6 / 18 |

These are edition 1 UTF-16 range coverage metrics. GLiNER Multi PII
is distinct from the desktop GLiNER X-Small. The desktop model had
a smaller difference in this screen, with 252 excess units on arm64
and 237 on x64. A [second x64 run](x64-screen-4x4.json) using four
processes and four threads per process produced identical range and
output hashes for all adapters. Only Privacy Filter's score digest
changed. The experiment does not isolate ISA, operating system, native
kernels, tokenization or numerical effects. The [next test](../benchmark-refresh.md)
should compare the actual model inputs and a second execution backend.

## Parallel inference

The separate paired pilot used 240 examples and the two race adapters.
At a matched two processes and two threads, the Nym Small ranges and
outputs matched across [arm64](arm64-pilot.json) and [x64](x64-pilot.json).
GLiNER X-Small differed in ranges and output. It covered the same
amount of marked text in aggregate but replaced 885 versus 893
unmarked units.

The Ryzen completed the paired pilot with one process and one thread,
four processes with four threads, eight with two, and sixteen with two.
[All four](scaling.json) and the separate two-by-two run had the same
prediction and output fingerprints. The four-by-four repeat reused all
30 checkpoints. Four and eight processes finished close together in
this single short run. Sixteen processes took longer. Use eight with
two threads as a starting point for a longer batch, subject to available
memory. This is not a measured optimum. These shared-load runs included
startup and loading, ran in a fixed order and were not repeated as
quiet timings. Do not present them as model speed comparisons.

## Full preparation

Both hosts completed [all 94 tasks](preparation.json) with zero reused
checkpoints. The coordinator ran three workers and the Ryzen ran eight,
each with two intra-op threads. Each host replayed 6,496 development and
2,505 validation cases through all four default tracks without scan
errors. Nym Small had identical final output hashes on each split.
GLiNER X-Small, union and cascade differed on both splits. For example,
the GLiNER track had 84 and 85 whole misses respectively on validation,
and 86 and 84 control alarms. These are counts from different runs.
Differences of totals do not tell us how many individual outcomes flipped.
No trial, model selection or final holdout was involved.

Reproduce with the worker guide's race preparation command, substituting
the worker count for each host. The `tracks` tuples in the report contain
track name, development and validation output digests, then development
and validation counts from the ledger. The two worker budgets and load
conditions differ. This is a functional integration test, not a hardware
speed comparison.

## Provenance

The coordinator ran `17411328abdd2a7e76f7148a0f59325d43ff16a5`.
The linked worker applied only the worker patch to an ignored archive
of `0740c6ee0e4bc167fed8695b79e2e0ed26f7ac93`. The latter appears as
the enclosing revision in the x64 reports. The decompressed Git patch
SHA-256 was `5abe6ad8c3ecf9ef1260c8d2698c0b2fa3fcbf21d28e5de1fb5c7c9059b3f780`.
Both hosts computed source digest
`265dafecb16fd82dacd075773fc442d2d88dedeb067d351361b1ea87982b78ad`.
Both used Node 24.18.0 and onnxruntime-node 1.27.0.
The worker recorded an AMD Ryzen 9 5950X with 32 logical CPUs on
Linux x64. The coordinator recorded an Apple M1 Pro with 10 logical
CPUs on macOS arm64. Worker attempts that failed before startup on
sandboxed Git access were excluded and their logs kept locally.

Run the [worker commands](../worker.md) at the measured revision using
`pilot` and `screen` with the listed budgets and new names. Compare
the resulting reports with `node scripts/worker-exchange.ts compare`
from a checkout containing the exchange helper. The helper was added
after the pilot harness and is outside the inference digest. For each
host keep the individual timing samples and local logs. Only aggregate
reports and digests travel back through T3.
