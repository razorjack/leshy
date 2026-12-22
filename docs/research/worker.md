# Optional research worker

Run locally unless the user asks for another machine for this session.
The worker has no discovery, scheduler, polling service or automatic
failover. All commands below run on the host where you invoke them.
If a requested machine is unavailable, preserve the job and report the
blocker. A different machine can produce different answers.

For offline Nym Small or paired GLiNER and Nym studies, see the
[optional CUDA runner](cuda.md). It has separate caches, an explicit
CPU reference and a replay check for all four race tracks. The commands
below still use CPU inference even with a GPU installed.

## Local commands

Use the repository Node version and lockfile. On a new installation
run `npm ci`, then `npm run benchmark:v1:fetch` to populate and verify
the pinned assets. Only the two paired models are needed for pilot
and race. Once assets are present, inference runs offline. Keep the
[usual sequential workflow](../evaluation/race.md) when no parallel
budget is requested.

```sh
npm run research:worker -- info
npm run research:worker -- pilot check-serial 1 1
npm run research:worker -- pilot check-parallel 8 2
npm run research:worker -- screen check-adapters 4 4
node scripts/worker-exchange.ts compare .benchmark/workers/check-serial/report.json .benchmark/workers/check-parallel/report.json
```

The arguments after the workload are the run name, simultaneous
processes and ONNX intra-op threads per session. A process runs one
inference at a time. Inter-op parallelism is one. The paired processes
each load two models, which have separate thread pools. The product
of workers and threads budgets active inference parallelism. It does
not limit total OS threads, runtime helpers or idle spinning. Do not
stack runs. The harness checks available logical CPUs and requires
2 GiB available per paired process or 3 GiB per screen process at
startup. This is a conservative admission estimate, not a memory cap.
Check CPU quotas, affinity, available memory, competing work and disk
space before selecting a budget.

| Command                            | Synthetic workload                                                                | Unit of work                                      |
| ---------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------- |
| `pilot`                            | 240 previously published examples, four repetitions of each format in each locale | Eight documents, both research models             |
| `screen`                           | 60 previously published examples, one per format and locale                       | One process per adapter, including rules          |
| `regression`                       | All 600 examples from the December 17 evaluation                                  | Same 12 independent jobs                          |
| `npm run race -- prepare NAME 8 2` | 6,496 development and 2,505 validation examples                                   | 96 documents per task, then four baseline replays |

The pilot uses the [race adapters](../../scripts/race/cache.ts) and
the default GLiNER and Nym research tracks. The two screens use
[edition 1 adapters](../../scripts/benchmark/v1/inference.ts) and
the previous calibration cutoffs. The regression command checks the
old evaluation set on the current engine. It does not recalibrate,
regenerate the website or establish a new test set. Do not compare
pilot scores directly with the screens. None of these commands reads a
sealed panel.

### Preparation and interruption

The [pool](../../scripts/worker/pool.ts) writes to the ignored
`.benchmark/workers/NAME/` directory. It records source, model
manifest and corpus hashes, Git revision, host, Node and ONNX versions,
load classification and resource budget. Sessions verify model files
against pinned hashes before inference. Each completed task is saved
by atomic rename. On restart the pool verifies its checksum against
the run and task identity. Results are read back in corpus or registry
order, regardless of completion order. Any missing tasks are rerun.
Invalid checkpoints or different settings require investigation and a
fresh name. Use a fresh name for measurements too. Reuse saves work
and invalidates elapsed-time comparisons.

After a disconnect, check the thread, active processes, checkpoints
and final report before retrying. An abrupt termination can leave a
lock. Confirm the recorded process and its children are gone before
moving the abandoned lock aside. A race preparation also holds the
ordinary campaign lock. Retry the identical command only if preparation
did not finish. A completed race has a ledger and paired cache under
`.benchmark/race/NAME/`. Read it with `npm run race -- status NAME`.
The ledger records the worker budget. Verification reruns live inference
with the same thread setting and checks its fingerprint. Selection,
verification and one-time final evaluation still have a single owner.
Do not start a parallel trial writer or copy a prediction cache between
hosts. Start a new campaign when the protected harness changes.

### Timing

Follow the [timing protocol](timing.md). The pool instruments each child.
Record the coordinator too, and keep the exact commands, platform
conditions, console log and local timing directories together.

```sh
LESHY_LOAD=shared LESHY_RUN=check-8x2 node --import ./scripts/record-timing.ts scripts/worker/cli.ts pilot check-8x2 8 2
LESHY_LOAD=shared LESHY_RUN=race-8x2 node --import ./scripts/record-timing.ts scripts/race/cli.ts prepare race-8x2 8 2
```

Pool elapsed time includes process startup, model verification, loading,
inference and checkpoint writes. It excludes subsequent race scoring.
Per-call timings in a parallel cache reflect contention. Use them only
for exploration. Measure publication latency separately, one model at
a time, on the named machine with quiet repeated passes in reversed order.
Record native Node and Electron WebAssembly results separately.

## Working through linked T3 environments

1. On explicit request, check `t3_environment_links`, resolve the
   destination project with `t3_project_list`, then use
   `t3_thread_launch` with that environment and project. Check the
   remote checkout and installed dependencies first. A new thread
   uses its own project files. It does not inherit local edits, model
   files, ignored caches or the coordinator's working directory.
2. Give the worker its task, permitted operations, workload, limits,
   output format and stop conditions in the initial request.
   `t3_thread_send` can carry follow-ups. A message acknowledged as
   delivered is not evidence that its commands ran. Use
   `t3_thread_wait` and `t3_thread_read` with the remote environment
   and thread IDs to check actual completion.
3. Prefer a shared committed revision already present on both machines.
   If a small worker change is local, the patch procedure below avoids
   pushing or altering the other checkout. A linked thread alone gives
   no permission to publish, update a remote branch or share private
   inputs. Transfer only reviewed source and synthetic aggregate reports.
4. Return the reports, compare identities and hashes, and keep timing
   records, weights, raw predictions, trial ledgers and synthetic
   per-document data on their originating machine. Keep human decisions
   and the public research notes in the coordinator checkout.

### Small patches and aggregate exchange

On the coordinator run the following with the worker's full base SHA.
Inspect the paths and diff before sending. The helper uses a fixed
research path list, rejects uncommitted changes there and refuses
dependency lock or Node version changes. It is not a general project
sync. For larger transfers or incompatible checkouts, arrange a shared
committed revision before running.

```sh
mkdir -p .benchmark/transfer
node scripts/worker-exchange.ts pack "$base" > .benchmark/transfer/package.json
```

Use a T3 message to carry the compressed base64 field with its SHA-256,
base, revision and source hash. In the pilot, a Codex worker used
`functions.exec` to extract this field from `t3_thread_read` and pass
the exact bytes to the shell. Check for truncation and read additional
chunks by item ID and text offset if needed. Never retype the blob.
Check the decompressed patch hash against the coordinator value and
review the paths and changes. Hashes detect corruption. Only apply
trusted changes authorized for the project.

In a fresh ignored directory, use a temporary build snapshot. These
commands assume a verified patch at `$job/worker.patch` and a relative
job path below `.benchmark/transfer`. Skip patch application for an
identical tree. Leave the existing checkout and refs alone.

```bash
set -e
test "$(git rev-parse HEAD)" = "$base"
build="$job/build"
mkdir "$build"
git archive "$base" | tar -xf - -C "$build"
git apply --check --directory="$build" "$job/worker.patch"
git apply --directory="$build" "$job/worker.patch"
ln -s "$PWD/node_modules" "$build/node_modules"
mkdir -p "$build/public/models" "$build/.benchmark"
ln -s "$PWD/public/models/gliner-x-small" "$build/public/models/gliner-x-small"
for vendor in Wismut newmean-ai balticml onnx-community openai urchade; do
  if test -d ".benchmark/$vendor"; then
    ln -s "$PWD/.benchmark/$vendor" "$build/.benchmark/$vendor"
  fi
done
cd "$build"
node --input-type=module -e 'import {sourceHash} from "./scripts/worker/plan.ts"; console.log(sourceHash())'
```

Verify the printed hash before running. A snapshot under a checkout
reports the enclosing repository HEAD. Save the base, patch checksum,
coordinator revision and source hash together. A scratch build is
suitable for a pilot. Use an exact clean revision for publication.
A thread handoff moves the coordinating conversation and is unnecessary
for a separate worker.

The [exchange helper](../../scripts/worker-exchange.ts) encodes the
requested aggregate reports as a single checksummed line. Review
the files first. The helper reads local files and does no networking.
Use T3 to read that specific command's output and save it verbatim
on the coordinator. Do not send the entire transcript.

```sh
# Worker
node scripts/worker-exchange.ts return .benchmark/workers/check-parallel/report.json
# Coordinator
node scripts/worker-exchange.ts receive .benchmark/transfer/envelope.txt check-return
node scripts/worker-exchange.ts compare .benchmark/workers/check-serial/report.json .benchmark/received/check-return/check-parallel.json
```

The comparison rejects differing workload hashes, Node or ONNX versions.
It reports model differences in ranges, outputs and counts. The paired
pilot combines both models' raw predictions into one fingerprint. A
different fingerprint can accompany identical ranges and outputs.
