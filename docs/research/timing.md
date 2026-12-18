# Recording performance measurements

Other work can run during accuracy experiments. When a job times out, mark it
incomplete. If predictions, model calls, outputs and scores reproduce, keep
the quality results. Treat concurrent work as a possible confounder for
timings, including cached estimates used to compare pipelines and the number
of trials that fit in a timed session.

## Before measuring

Give the run a unique ID and classify the machine as `quiet`, `shared` or
`unknown`. Use `shared` when CI or another substantial job overlaps a run.
Use `unknown` when unsure. Reserve `quiet` for runs with an observed idle
baseline, no competing jobs and stable power and thermal conditions.

Save a short recipe with the results under the ignored `.benchmark/timings/`
directory. Record these details for each comparison.

- Save the exact command, code revision, relevant uncommitted source snapshots,
  model and corpus hashes, trial IDs, settings and expected output hashes.
  Save only synthetic benchmark code and aggregate data.
- Record backend, runtime versions, thread limits, cache state, warm-up,
  measured operation, input order or seed, repetitions and process order.
- Note power source, energy mode, thermal warnings and known competing work.
  Use `unknown` for anything unobserved. Keep other projects anonymous.

## During a run

For a Node measurement, preload [the recorder](../../scripts/record-timing.ts)
from the repository root. This small example checks the recorder against
the campaign status command without timing a model or changing the campaign.

```sh
LESHY_RUN=paired-01-check LESHY_LOAD=unknown node --import ./scripts/record-timing.ts scripts/race/cli.ts status paired-01
```

The recorder prints a new directory for each invocation. It saves the Git
revision and dirty flag, runner and dependency lock hashes, hardware, kernel
and Node version. It samples system CPU counters, load averages where
available, free memory, process CPU time and resident memory at startup,
roughly once per second and at exit. Samples include UTC and elapsed time.
A blocked event loop can delay samples. A missing exit record or nonzero
exit code means the run is incomplete.

Save the recipe and per-input durations in corpus order alongside
`conditions.jsonl`. Record the start and end of the measured interval.
The recorder deliberately omits command arguments, process lists, document
text and environment dumps. For browser and Electron tests, also record the
actual renderer, inference backend and acceleration settings. Node process
CPU time alone excludes work done in other processes.

## Deciding what to report

Keep all passes, including slow ones. Report median, p95, p99 and sample
count per pass. Compare CPU activity before and during the run. High system
load can come from the benchmark itself. Counters cannot identify which
project ran or reconstruct the scheduler's exact state.

Use shared or unknown timings for exploration. Before publishing a speed
claim or using speed to choose a model, repeat the comparison on a quiet
machine. Use the same recorder, inputs and settings, start a fresh process
per candidate and reverse the candidate order on the second pass. If the
ranking changes or the difference is comparable to run-to-run variation,
report the uncertainty. Link the new records to the originals.

## Repeating the December 18 measurements

The local archive `.benchmark/timings/paired-01-original/` preserves the
six source snapshots, timing scripts, 13 full passes, edit probes and
`manifest.json`. It predates the recorder. Load samples and CI overlap
cannot be recovered from it. The [notebook](observations.md) describes the
measurement order and why these timings are provisional.

Use the original local campaign and matching sources. Check the protocol,
runner, corpus and trial hashes against the manifest and [trial log](paired-01.csv).
The original script reads the current leaders, so verify their IDs before
running it. The expected IDs are 146, 147, 142 and 152 for GLiNER, Nym,
union and fallback. Baselines are 0 and 1. Use a fresh pass identifier
because the original runner writes to a filename derived from that identifier.

```sh
work=.benchmark/race/paired-01/work
pass=$(date -u +%Y%m%dt%H%M%Sz)
LESHY_RUN=paired-01-142-$pass LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$work/live.mjs" union "$pass"
```

Use lowercase letters in the run ID. The runner checks the hash of the
scrubbed results and model calls. Keep its `time-union-<pass>.json` with
the conditions. Repeat for the other tracks in the recorded order. A
timing rerun needs neither new hill-climbing trials nor the final holdout.
