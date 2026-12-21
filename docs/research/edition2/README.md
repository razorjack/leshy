# Benchmark edition 2 · Where the two machines first disagree

The four models that changed scrubbed text in the [worker pilot](../worker-pilot/README.md)
received identical inputs on the two machines. **The first observed
difference was in native ONNX inference.** With single-threaded WebAssembly,
even the raw output tensors matched across the two hosts for all four
models. For GLiNER Multi PII, a change to the integer representation of
the same weights recovered most of the difference in full coverage on
Ryzen. It did nothing for Multilang.

Use separate tracks for the [historical native rerun](bridge.md) and
the shipping workers. WebAssembly in Node makes a useful reproducibility
check. We still need to run Electron and the browser build to describe
user-visible behavior. This study makes no change to the application,
published benchmarks, model files or score cutoffs.

## Experiment

On December 21, 2026 we replayed the same 60 public synthetic documents,
including 81 labeled mentions and 18 negative controls. We selected the
four models because their results had differed. These cases are a
diagnostic subset of edition 1, so a ranking here would be misleading.

- [Apple M1 Pro](arm64.json) ran macOS arm64. [AMD Ryzen 9 5950X](x64.json)
  ran Linux x64. Both used Node 24.18.0, native and web ONNX Runtime
  1.27.0, the worker source at `8ce8464` and SHA-256 verified edition 1
  files. Each model ran in a separate process under shared load.
- The [probe](../../../scripts/edition2/probe.ts) redirects the existing
  adapters' ONNX imports to a [session wrapper](../../../scripts/edition2/runtime.ts).
  It hashes tensor names, types, dimensions and exact data bytes before
  each call, then hashes the complete finite float32 logits before
  decoding. The order of GLiNER labels and the classifier label tables
  are checked separately. For each model we observed one call per case.
- Each process created two fresh sessions in each setting, in order
  of native two threads, native one thread, WebAssembly one thread.
  Native inter-op parallelism was one. Each pair had to agree on all
  summary counts and digests before the probe could save results.
  Changing the native thread budget left every logit unchanged on both
  hosts. The two-thread runs reproduced the earlier native pilot,
  including scores, ordered ranges and complete result digests.
- The counts below compare native one-thread and WebAssembly one-thread
  **within each machine**. A changed proposal means a difference in
  the ordered list of accepted source ranges and types. Text compares
  literal scrubbed strings independently of replacement metadata.

| Adapter          | M1 changed proposals | M1 changed text | Ryzen changed proposals | Ryzen changed text |
| ---------------- | -------------------: | --------------: | ----------------------: | -----------------: |
| GLiNER Multi PII |                   23 |              10 |                      60 |                 37 |
| GLiNER X-Small   |                    4 |               1 |                       8 |                  1 |
| BalticML         |                    2 |               1 |                       4 |                  2 |
| Multilang        |                   13 |               7 |                      14 |                  8 |

GLiNER Multi PII had 86,252 of 87,936 logits more than one unit apart
between native and WebAssembly on Ryzen. On the M1 Pro the count was
31,526. These include candidates that never survive decoding. The
desktop GLiNER X-Small had only 22 and 27 such differences respectively.
All three X-Small configurations fully covered 77 of 81 mentions even
though the text differed. A coverage total alone can hide a change.

## Testing integer saturation

[ONNX Runtime documents a potential saturation problem](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html#when-and-why-do-i-need-to-try-u8u8)
when multiplying unsigned 8-bit activations by signed 8-bit weights on
some x86 CPUs. A pair of products can exceed the range of a signed
16-bit intermediate. We tested the arithmetic and the model separately.

1. The [small graph](../../../scripts/edition2/integer.ts) multiplies
   16 terms of 255 by 127. Each output should be 518,160. Clamping
   each of eight pairs to 32,767 would give 262,136. Every signed
   output on Ryzen was exactly 262,136. The unsigned graph on Ryzen
   and both versions on the Mac gave 518,160.
2. The [encoding experiment](../../../scripts/edition2/encoding.ts)
   loads the verified model into memory and serializes it again using
   the schema bundled with the pinned web runtime. This unmodified
   control reproduced the native pilot exactly. For a second session
   it adds 128 to both the signed weight and its zero point and stores
   them as unsigned bytes. The centered value is identical because
   `(w + 128) - (z + 128) = w - z`. The intervention covers 81
   `MatMulInteger` nodes in Multi PII and 73 in Multilang. Other
   operations, including the GLiNER recurrent layer, stay unchanged.
   No modified model is saved. The serialized graph hashes matched
   across machines for each version.

| GLiNER Multi PII after resolution | Full | Partial | Whole miss | Controls changed |
| --------------------------------- | ---: | ------: | ---------: | ---------------: |
| M1 native, original or unsigned   |   68 |       1 |         12 |           3 / 18 |
| Ryzen native, original            |   47 |       6 |         28 |           6 / 18 |
| Ryzen native, unsigned            |   66 |       1 |         14 |           3 / 18 |
| WebAssembly, original on both     |   63 |       1 |         17 |           2 / 18 |

The unsigned version closed 19 of the 21 **net** full-coverage difference
on Ryzen. This is a difference of totals. It does not identify which
individual mentions came back. The two native versions on the M1
had identical accepted scores and results. Multilang kept identical
accepted scores and results under the transformation on each host,
despite the cross-host discrepancy. X-Small already used unsigned
weights for these matrix products. BalticML lacked these nodes.

The arithmetic and model interventions implicate the signed integer
path for Multi PII. They do not identify the exact CPU instruction
executed in each layer. A new encoding can also change graph fusions
and kernel selection. The remaining difference, the other three models
and the native to WebAssembly differences on the M1 are unresolved.
To test the mechanism more closely, compare the earliest differing
matrix outputs against exact integer accumulation for their actual
activations. Repeat on an independent CPU with different integer
instructions. Keep the published weights as the historical baseline.

## Replication on the remaining 540 documents

We excluded the 60 pilot documents and kept the same templates and
locales. These are familiar cases. We had already seen the historical
rerun totals when we chose this follow-up. This checks whether the
effect extends beyond the pilot within the same corpus. It provides
no independent estimate of generalization.

The [replication](replication.json) covers 729 marked mentions and
162 clean controls. Each host ran the current engine with two native
threads and one session per encoding. The original signed results plus
the pilot reconcile with the full 600-case current-engine results
on each machine. Both hosts used the same two serialized graph hashes.

| Multi PII pipeline  | Full | Partial | Whole miss | Controls changed | Unmarked units replaced |
| ------------------- | ---: | ------: | ---------: | ---------------: | ----------------------: |
| Ryzen, signed       |  439 |      26 |        264 |               71 |                    4432 |
| Ryzen, unsigned     |  588 |      13 |        128 |               16 |                     382 |
| M1, either encoding |  578 |      10 |        141 |               17 |                     422 |

The Ryzen intervention changed 358 of 540 scrubbed texts. It took
190 mentions to full coverage and moved 41 away from it. Of 264
previously untouched mentions, 187 gained some coverage. **51 other
mentions lost their last covered unit.** These transitions overlap
and must not be added together. The unsigned version gained 2,738
marked UTF-16 units and lost 832. The M1 stayed identical in scores,
ranges and output text. The Ryzen unsigned result even exceeded the
Mac full count here, so similar totals do not establish parity or
make the new encoding a safe replacement.

## Reproduction

Use the [worker setup](../worker.md) and the project Node version with
the committed lockfile. On each host choose two new output directory
names for the two loops. Keep inference offline after model setup.
The recorder saves local conditions. These runs cannot establish speed.

```sh
for model in gliner-multi-pii gliner-x-small baltic multilang; do
  LESHY_LOAD=shared LESHY_RUN=e2-$model node --import ./scripts/record-timing.ts scripts/edition2/probe.ts "$model" paired || break
done
for model in gliner-multi-pii multilang; do
  LESHY_LOAD=shared LESHY_RUN=e2-encoding-$model node --import ./scripts/record-timing.ts scripts/edition2/encoding.ts "$model" encoding || break
done
LESHY_LOAD=shared LESHY_RUN=e2-replication node --import ./scripts/record-timing.ts scripts/edition2/replicate.ts
npm run test -- tests/edition2-runtime.test.ts
```

The [replication runner](../../../scripts/edition2/replicate.ts) writes
`.benchmark/edition2/replication.json` once per host. The versioned
copy combines those summaries under the respective architectures.
The two original host JSON files here collect the sorted per-model summaries under
`data` and `controls` from the two directories under `.benchmark/edition2/`.
The [tests](../../../tests/edition2-runtime.test.ts) check the archived
pilot, probe hashes, runtime agreement, arithmetic and transformation.
The worker used a verified build under the checkout at `0740c6e`.
The source hash in each report identifies the benchmark code actually
run. No prediction cache or document crossed hosts.
