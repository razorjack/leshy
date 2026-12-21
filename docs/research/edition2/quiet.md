# Edition 2 performance protocol

**Both passes completed on December 21, 2026.** See the
[Ryzen results](../../evaluation/v2/timing.md). For any new run,
wait for an explicit all-clear for shakuras. A passing
idle check cannot detect every competing game or research job. Do not
start a timer, background watcher or scheduled run in response to a
passing check. Use the same Ryzen build and verified checkpoints as
the [application evaluation](../../evaluation/v2/application.md).
Follow the [timing protocol](../timing.md) for all measurements.

## Workloads

- Run the eleven original adapters and rules in separate Node processes
  on the 94 complete plain pairs from session 1. Load the verified model
  once, use the fixed edition 1 floor, two intra-op threads and one
  inter-op thread. The rules baseline skips model inference. Record load
  separately. Warm with the first eight inputs, then time inference and
  resolution together on all 188 documents in order. Check every output
  against its session 1 digest after timing it.
- Run the actual Electron GLiNER and Chromium demo workers and the
  experimental Electron Nym worker in separate processes and fresh
  profiles. For each, use four workloads. Plain, early and late each
  contain 192 requests, with a cache reset before each request. The
  edit workload has 96 sequences of six requests, with a reset only
  before the first revision. Retain all durations in order. Match
  every workload's complete result digest against the correctness run.
- Each process starts a fresh worker. Measure worker warmup from just
  after construction to the ready response, including the startup probe.
  Measure the subsequent message round trips including structured cloning.
  Exclude editor debounce, shell launch and delivery over the internet.
  The demo page first loads its own example. Its app worker remains
  resident alongside the measured worker. Report this when discussing
  memory or startup. Neither filesystem cache nor OS page cache is flushed.
- Desktop requests WebAssembly with up to six threads under cross-origin
  isolation. The demo uses one. Keep the renderer versions, isolation
  state, reported core count and worker assets fixed. Keep Node and
  renderer numbers in separate tables.
- Record Linux process peak RSS for Node, including harness costs. Record
  renderer VmHWM in KiB for each live renderer descended from the test
  process. This includes the UI, runtime and retained results. Do not sum
  peaks, attribute them to the model alone or convert a missing reading
  to zero. Exclude ambiguous multi-renderer readings from single-renderer
  comparisons. The Node recorder's RSS is for the driver only in these runs.

## Preflight without measurement

Run from the verified scratch build on shakuras, after collecting the
correctness report. This checks inputs, the build and schedule without
starting a browser, loading a model or preloading the recorder.

```sh
node e2e/edition2-quiet.ts --plan
```

The dry run on shakuras verified 188 native inputs and worker batches
of 192, 192, 192 and 576 requests. It returned runner digest
`2e10b93885ed4189cab5eef219c4f4fee6d79d2332e2d452a82258b35a3baed0`
and application report digest
`3e77296da96fb44af9f58c1edcabba8c69bdc0b7945c8c670e4d4eb20224af2a`.
Both passes used these digests.

Expect 48 unique job IDs. Each pass has 12 native jobs and 12 app
jobs. Pass B reverses the order of pass A. Record the printed runner
and report digests with the exact command, CPU governor, power source,
thermal observations and other work, marking unknowns explicitly.
The recorder's Git revision in an ignored archive belongs to the outer
checkout. Use the application report for the source and build identities.

## After the user confirms the machine is free

Confirm that no competing task has started and that power and cooling
are stable. Use a unique prefix. This Bash recipe stops on failure.
Keep partial data, identify affected jobs, and repeat affected comparisons
in both orders under a fresh prefix. Never overwrite the earlier results.

```bash
set -euo pipefail
unset ELECTRON_RUN_AS_NODE WAYLAND_DISPLAY DISPLAY
export XDG_SESSION_TYPE=x11 LIBGL_ALWAYS_SOFTWARE=1
export TMPDIR="$(mktemp -d /tmp/leshy-quiet.XXXXXXXX)"
export LESHY_LOAD=quiet LESHY_QUIET_CONFIRMED=yes
prefix=e2-quiet-01
node e2e/edition2-quiet.ts --plan
jobs=$(node --input-type=module -e 'import {schedule} from "./scripts/edition2/quiet-plan.ts"; console.log(schedule.map(j=>j.id).join(" "))')
for job in $jobs; do
  export LESHY_RUN="$prefix-$job"
  xvfb-run -a node --import ./scripts/record-timing.ts e2e/edition2-quiet.ts "$job"
done
rmdir "$TMPDIR"
```

Before each measurement, the runner requires at least 95% aggregate CPU
idle over 15 seconds. Review the recorder samples during each run too.
Keep the per-job JSON in `.benchmark/s2/quiet/` with the matching
`.benchmark/timings/` records. Reject mismatched digests, incomplete
samples, fallback, missing exits or changed workload order. Report
sample counts, nearest-rank median and p95 by workload and pass, and
break edits down by revision. Report individual load and warmup samples.
If the ordering reverses or variation between passes is as large as
the difference, report the uncertainty and repeat before making a claim.

## Recorded run

Shakuras ran the [application build](application.md#reproduction-on-shakuras)
with the frozen runner from `2025cb9`. The outer checkout reported
`0740c6e`. The runner and application hashes above identify the code in
the ignored build. The host ran Linux 7.3.9-300.fc45.x86_64 on an AMD
Ryzen 9 5950X with 32 logical CPUs available. The governor read
`performance` at observation points. Temperature readings were 48.375 °C
before A, 77.125 °C between passes, 67.125 °C before resumption and
55.125 °C after B. Power source, thermal warnings and competing activity
beyond the user's all-clear and the recorded counters are unknown.

Prefix `e2-quiet-01` completed 44 jobs. The idle check for
`b-native-pii-large` failed before any measurement. The worker kept
the failed attempt's log and stopped. A separate 15-second check
observed 95.14% idle. Prefix `e2-quiet-02` resumed with that same job,
then ran Newmean Small, GLiNER X-Small and rules. Each job repeated
the normal idle check. The minimum accepted baseline was 95.247%.
No timed attempt was replaced. For the native Small and Large jobs,
pass B showed higher CPU activity and slower timings. Do not rank
them against close alternatives without another quiet comparison.

The [conditions table](../../evaluation/v2/timing-conditions.csv)
reports preflight idle and aggregate busy percentages. Busy uses
one minus the idle share of system CPU ticks between the last recorder
sample at or before job start and the first at or after job end. This
bracket includes loading and warmup and can extend beyond short runs.
Load and free-memory extrema cover the full recorder lifetime. The
system figures include the job itself.

The [archive](../../evaluation/v2/timing.json.gz) contains all 48 job
JSON objects ordered by start time. Each includes the unrounded
durations in request order and a summary of the matching recorder log
with its SHA-256, header, exit, sample count, time bounds, tick deltas
and extrema. The raw logs, failed preflight and session recipe remain
in the scratch build under `.benchmark/timings/`. The archive SHA-256
is `21e28576b69c509941e10a9a87a374506bc376c2e0974c40cbddd39a51a459ef`.

The [exporter](../../../scripts/edition2/timing-export.ts) reconstructs
the corpus hashes, excluding pairs `b02` and `c01` only for native jobs.
It verifies the application output digests against the correctness
archive. For native jobs the worker checked individual hashes against
the session 1 checkpoints. The exporter checks the two ordered output
digests agree per adapter. It also checks schedule, baseline, host,
versions, sample bounds and exits. CSVs round to three decimals after
computing nearest ranks. Positive paired deltas mean Nym took less time.

## Renderer memory

The [runner](../../../e2e/edition2-quiet.ts) enumerated Linux process
descendants through each thread's children file and looked for the
exact argument `--type=renderer` before reading `VmHWM`. All 24 jobs
returned empty arrays. Reading the recorder's own process files worked.
We cannot distinguish missing descendants, a short-lived process,
argument mismatch or a missing counter from these arrays.

Before a memory rerun, obtain the Electron window's OS process ID
directly and cross-check Chromium's process list against the live
page. Require an unambiguous renderer and a positive peak in a smoke
test for each runtime. Record failures separately. Keep the existing
latency samples and report memory from a separate run if available.
