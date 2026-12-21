# Edition 2 performance protocol

**Prepared only.** Wait for an explicit all-clear for shakuras. A passing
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
The measurement path remains untested.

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
