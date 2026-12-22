# Optional CUDA research runner

Use `npm run research:cuda` for offline experiments on synthetic data.
It runs on the current machine. Use a remote worker only when requested.
The [worker](worker.md), [race campaigns](../evaluation/race.md) and
shipping apps keep their existing inference paths. Each run has its own
directory under `.benchmark/cuda-runs/`. Never copy these predictions
into a CPU campaign or use a GPU result to approve a threshold change.

## Recommended workflow

After setup, start with the 240 public pilot documents. Use fresh run
names. The presets record timing conditions and check the execution
providers. The final commands reuse the resulting caches.

```sh
export LESHY_LOAD=shared
npm run research:cuda -- run pilot-cpu pair cpu pilot 4
npm run research:cuda -- run pilot-mixed pair strict pilot 2
npm run research:cuda -- verify pilot-cpu pilot-mixed
npm run research:cuda -- compare pilot-cpu pilot-mixed nym sweep
```

`run NAME MODEL BACKEND SUITE [WORKERS]` uses the following settings.

| Model  | Backend  | Workers                                         | Batching                                                 |
| ------ | -------- | ----------------------------------------------- | -------------------------------------------------------- |
| `nym`  | `cpu`    | One by default                                  | One document per call                                    |
| `pair` | `cpu`    | Two by default, split evenly                    | One document per call                                    |
| `nym`  | `strict` | One GPU process                                 | Up to 64 documents and 2,048 padded tokens per call      |
| `pair` | `strict` | Two CPU workers by default plus one GPU process | GLiNER alone on CPU at batch one, Nym on GPU at batch 16 |

CPU workers use one inference thread each and global ordering. GPU
workers use two threads, length ordering and `NVIDIA_TF32_OVERRIDE=0`.
The [pilot results](#why-these-presets) explain why the models use
different devices. No GPU is necessary to run the CPU references.

```sh
npm run research:cuda -- run stress-ref nym cpu stress 4
npm run research:cuda -- run stress-gpu nym strict stress
npm run research:cuda -- verify stress-ref stress-gpu nym floor=0.85
npm run research:cuda -- verify pilot-cpu pilot-mixed union nymFloor=0.4
```

`verify CPU_RUN STRICT_RUN [TRACK [key=value ...]]` requires a batch-one
CPU reference, the same corpus, model choice, runtime versions and current
worker source. It checks ordered cache contents, then runs the standard
race evaluator twice per input and backend. Paired runs check GLiNER,
Nym, union and cascade by default. Standalone runs check Nym. Specify a
track to check one parameter combination. A mismatch in full results,
model calls or counts exits nonzero. Use `compare` for score drift and
exposure diagnostics. Agreement applies only to the tested settings.
The replay never opens validation or final panels, writes a race ledger
or measures live cascade speed.

## Setup

Use an isolated checkout with the [worker setup](worker.md), the repository
Node version and the lockfile. Only the two paired models are required.
The runner verifies the pinned assets before loading a model. No package
change is needed. The CUDA path requires the Linux x64 provider from the
locked ONNX Runtime Node package and compatible NVIDIA user libraries.
Check the dependency list on the target machine.

```sh
nvidia-smi
ldd node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime_providers_cuda.so
```

For the December 21 experiment, the following optional libraries lived
entirely in scratch outside the installation. Use a fresh directory.
Only set the library path in the experiment shell.

```sh
libs="$PWD/.benchmark/cuda-libs"
uv pip install --target "$libs" --no-deps \
  nvidia-cublas==13.11.0.59 nvidia-cuda-runtime==13.5.76 \
  nvidia-cuda-nvrtc==13.5.79 nvidia-cufft==12.5.0.65 \
  nvidia-curand==10.4.5.76 nvidia-cudnn-cu13==9.29.0.40
export LD_LIBRARY_PATH="$libs/nvidia/cu13/lib:$libs/nvidia/cudnn/lib"
```

The optional `gliner-fp32` diagnostic uses the unquantized ONNX export from
the same upstream revision. It uses the pinned tokenizer and a separate
weight file with its own SHA-256. To obtain it in a fresh scratch build,
run the following commands before going offline.

```sh
mkdir -p .benchmark/cuda-assets
curl --fail --location --no-clobber --proto '=https' \
  https://huggingface.co/knowledgator/gliner-x-small/resolve/d51a0984d11084a55f9df3899d9dbf7704f580f5/onnx/model.onnx \
  -o .benchmark/cuda-assets/model.onnx
echo '6b349feedf138431e22be9bc26221511e2774503517c8713c0531bee499d4164  .benchmark/cuda-assets/model.onnx' | sha256sum --check
```

## Custom runs and diagnostics

Follow the [timing protocol](timing.md). Check available memory, CPU
affinity, competing work and free GPU memory first. Give each fresh process
a unique ID. Reverse the order for the next pass. Classify load honestly.

```sh
export LESHY_LOAD=shared
unset NVIDIA_TF32_OVERRIDE
run_cuda_study() {
  id=$1
  shift
  LESHY_RUN="$id" node --import ./scripts/record-timing.ts scripts/cuda/cli.ts "$@"
}
run_cuda_study n-cpu nym cpu development 1 16 1 global
run_cuda_study n-base nym cuda development 16 1 2 length
run_cuda_study n-strict nym strict development 16 1 2 length
run_cuda_study n-capped nym strict development 64 1 2 length 2048
node scripts/cuda/cli.ts compare n-cpu n-capped nym sweep
run_cuda_study p-cpu pair cpu development 2 16 1 global
run_cuda_study p-mixed pair strict development 16 14 1 length
node scripts/cuda/cli.ts compare p-cpu p-mixed gliner
node scripts/cuda/cli.ts compare p-cpu p-mixed nym
```

Arguments are `MODEL BACKEND SUITE BATCH WORKERS THREADS [ORDER [TOKEN_BUDGET [MAX_PENDING]]]`.

- `nym`, `gliner` and the optional `gliner-fp32` load one model per worker.
  `cpu` uses CPU only. `cuda` inherits the environment. `strict` sets
  `NVIDIA_TF32_OVERRIDE=0` before forking CUDA workers. Both GPU modes
  allow CPU operators. The override requests conservative math. It does
  not ensure bitwise reproducibility.
- `pair` evaluates both default research tracks independently on every input.
  CPU splits workers evenly between the models. A mixed run uses WORKERS
  CPU processes for shipped GLiNER, plus one two-thread GPU process for Nym.
  GLiNER always uses global order and batch one in a pair. Batch, order and
  token arguments then describe Nym. Count each input once for throughput.
- Use at most 16 CPU workers or one GPU process. THREADS sets ONNX intra-op
  parallelism, with inter-op one. Budget the mixed GPU process as two more
  threads. Leave room for the coordinator and runtime helpers. The admission
  check estimates 2 GiB available per process. It cannot guarantee a fit.
- `pilot` selects 240 public examples. `development` selects 6,496 development
  documents and `sample` selects a deterministic quarter of them. `stress`
  generates 576 synthetic examples from 12 templates and 48 field sets.
  They include ANSI escapes, decomposed accents, astral characters, nested
  quotes, window boundaries and multi-window logs. The repeated names and
  templates limit generalization. `boundary` adds a separate synthetic suite
  of 2,304 documents. Half target the first three Nym window joins, after
  222, 412 and 602 content tokens, with names or a multi-byte symbol. The
  others mix short records and second-pass names with long documents.
  These commands do not run held-out panels.
- Start at batch one. Choose a power of two up to 64 for Nym or up to four
  for GLiNER. For Nym, the optional budget limits padded tokens per ONNX
  call to 1024, 2048 or 4096. Zero disables it through batch 16. A single
  over-budget window fails. GLiNER batching can change the target prediction
  when only another member of the batch changes. Use it for diagnostics.
- `original` assigns successive inputs round-robin. `length` sorts each
  worker's successive blocks of 256 by increasing UTF-16 length. `balanced`
  sorts blocks of 256 longest first before round-robin assignment. `global`
  sorts the full set longest first and alternates the direction of assignment
  after each round. Results return to corpus order.
- Standalone CUDA Nym accepts an optional final bound of 1, 2, 4 or 8 groups
  in flight per worker, including the group in inference. The coordinator
  returns a credit after resolving all documents in a group. This limits
  the IPC backlog and can reduce latency. Zero leaves scheduling to IPC.
  For example, `run_cuda_study n-two nym strict development 64 1 2 length 2048 2`
  keeps at most two groups outstanding.

A group can issue several ONNX calls for overlapping windows and name
recovery. With a token budget, the runner groups pending windows by actual
token width, longest first. It zero-pads shorter tensors, masks padding,
checks logits and routes the original slice back to each waiting document.
The budget applies to one call. The runner retains all inputs and compact
per-document results in memory for these fixed workloads.

## Verification and timing

GPU runs record the device inventory, driver version, visibility mask,
free memory and utilization reported by `nvidia-smi` at startup.
Each worker verifies model assets, creates one session and warms its first
group twice. The first group records an ONNX profile. A missing matrix
multiplication on the requested provider fails the run. Inspect both
providers in `warmup[].operators` in the report. Counts span all calls in
that first group. They do not measure GPU cycles or operator time.

The warm interval starts when the coordinator releases all workers. It
includes tokenization, hashing the unpadded feeds, windowing, batching,
inference, validation, decoding, IPC, default-track resolution, scoring,
worker shutdown, restoring order, checksums and writing results. Measure
process launch through exit separately to include imports, generating and
assigning inputs, initial sorting, session setup, warmup and the final
report. `coldMs` is an internal elapsed time before final reporting.
`inferenceMs` and `latencyMs` measure from group start through adapter
completion and through resolution respectively. Neither counts the final
file write. Each is a distribution over documents, including group waits.

For VRAM, sample `nvidia-smi --query-compute-apps=timestamp,pid,used_memory`
with `--format=csv,noheader,nounits -lms 100` through exit and match the GPU
worker PID. The sampled peak is a lower bound. Record total device memory
use separately. The desktop and other applications can also use VRAM.

Use `.benchmark/cuda-runs/ID/report.json` only after a successful exit.
Inference and resolution failures are counted separately in `failures.json`
when collection finishes. A failed warmup, missing worker or interrupted
process can leave only partial files. Use a fresh ID after investigation.
Keep profiles, individual rows, offsets, timings and inputs local.

`compare BASE RUN [MODEL [sweep]]` checks run identity, corpus and result
checksums. Name the model for pairs. Check both command arrays for changes
of backend or weight format. It compares unpadded feeds, ordered semantic
spans, scores on matched (start, end, type, detector) tuples, resolved
source ranges and types, scrubbed text and complete results. Repeated
tuples match in occurrence order. Use `unique` to exclude ambiguous matches.

`sweep` replays the default track at additional score floors of 0.30, 0.50,
0.70, 0.85, 0.95 and 0.99. It requires the original source. It reuses a
result only while the accepted span list is unchanged. The impact report
counts changed eligible lists, resolved ranges and output documents.
`exposed` and `recovered` count newly uncovered and newly protected marked
UTF-16 source offsets, including separators. These are aggregate differences
relative to the first run. Equal counts can conceal different gaps. Matching
outputs do not establish score parity or redaction quality.

Two optional probes accept `cpu` or `cuda` and inherit the math override.
Use independent IDs. Keep logits local. The margin probe examines a
particular close label decision on synthetic stress data. The companion
probe compares singleton, duplicate, equal-shape neighbor and swapped-slot
predictions for shipped GLiNER on the public pilot.

```sh
LESHY_RUN=margin-probe node --import ./scripts/record-timing.ts scripts/cuda/margin.ts cuda
LESHY_RUN=peer-probe node --import ./scripts/record-timing.ts scripts/cuda/companion.ts cpu
```

## Why these presets

The December 21–22 pilot used a Ryzen 9 5950X, GeForce RTX 3070 Ti
8 GiB, NVIDIA driver 620.85.02, Node 24.18.0 and ONNX Runtime 1.27.0.
The experiment used a scratch build based on `a912085` and the pinned
quantized exports. Shared desktop load makes these planning estimates.
Rerun quietly before using performance to select a model or publish a
speed comparison. The table shows warm documents per second in two
passes with reversed execution order on 6,496 development examples.
The CPU throughput comparisons include batching. Verification always
uses batch one as its reference.

| Models | Configuration                                      | First | Reverse |
| ------ | -------------------------------------------------- | ----: | ------: |
| Nym    | CPU, 16 workers, batch two                         | 300.6 |   281.0 |
| Nym    | Strict CUDA, batch 64, 2,048 padded tokens         | 832.9 |   842.6 |
| Pair   | CPU, eight workers per model, Nym batch two        | 148.1 |   145.7 |
| Pair   | GLiNER on 14 CPU workers, strict CUDA Nym batch 16 | 282.4 |   284.7 |

Nym with TF32 disabled matched CPU semantic ranges, resolved ranges
and scrubbed text at the default cutoff on development, stress and
boundary inputs. Scores still changed on 5,289 development documents.
Choosing cutoffs between observed scores produced output differences.
The unrestricted CUDA diagnostic changed one stress output and three
boundary outputs even at the default cutoff. The latter exposed a
space in each of three variants of the same example.

GLiNER's quantized operators still ran on CPU in the CUDA profile.
On the 1,624-document sample, strict CUDA at batch one changed five
scrubbed outputs and processed fewer documents per second than 16 CPU
workers. Even on CPU, changing a batch peer can change the target
prediction. See the [companion experiment](observations.md#another-document-in-the-batch-can-change-a-redaction).

## Integration check on December 22

On the same Ryzen and GPU under shared load, the recommended pilot
commands matched CPU results and model calls on all four tracks.
The seven Nym sweep cutoffs changed no scrubbed outputs or marked
coverage. On the stress suite, both the default Nym floor and 0.85
matched CPU on all 576 inputs. Raw Nym scores still differed on 207
pilot and 521 stress inputs. Both GPU warmup profiles recorded 166
`MatMul` and 32 `FusedMatMul` events on CUDA. GLiNER ran on CPU.

On an M1 Pro, the batch-one paired reference produced identical
predictions and score counts to `npm run research:worker -- pilot`
with one worker and one thread on the same 240 pilot documents.
Both machines ran the same worker source, identified by
`cf626afadcdbe925894d33a507180999eb5d348dfb2ee3ec61e70ecf03da8ec5`.
Each comparison used a reference from its own machine.
