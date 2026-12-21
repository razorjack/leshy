# Edition 2 historical rerun protocol

Run the [archived comparison](../../../scripts/edition2/bridge.ts) on the
Ryzen 9 5950X with native ONNX Runtime 1.27.0, Node 24.18.0, two intra-op
threads and one inter-op thread per session. Use the original verified
assets for all eleven models and include rules alone. The unsigned
encoding diagnostic is excluded. No recalibration or detector changes.

## Fixed comparisons

- Read the two sets directly from the [archived ranges](../../evaluation/v1/predictions.jsonl.gz).
  Keep the 600 documents called `fresh` in December separate from the
  1,920 called `original`. Both are regression sets now.
- Preserve the [original runner](../../../scripts/benchmark/v1/run.ts)
  policies. Apply the [selected floors](../../evaluation/v1/runtime.csv)
  on the 600. On the 1,920 use the adapter outputs with no further
  filtering except GLiNER at 0.25 for addresses and 0.35 otherwise.
- Reproduce the old engine and adapter at `0a5c22d`. Only the
  [session wrapper](../../../scripts/edition2/fixed.ts) adds the two thread
  options to the old adapter. The installed dependencies match both
  locks apart from the root application version. Use the worker source
  at `8ce8464` for current code. Run both engines independently on each
  case in the same process, each with its own inference session.
- Compare archived M1 Pro final ranges with the old engine on Ryzen.
  This contrast includes changes to runtime settings and host. For
  engine effects compare old and current runs **on Ryzen**. Count
  documents with different model ranges, accepted scores, final ranges
  and literal output separately. Count newly covered and uncovered
  marked UTF-16 offsets separately. A new whole miss loses the last
  covered unit of an occurrence. A recovery covers at least one unit of
  a formerly untouched occurrence. Report excess units and false alarms
  alongside coverage. The legacy scorer measures coverage, not export
  safety. The independent panel needs additional output-level measures.
- Abort incomplete runs. Check each partition against case order and
  its checksum. Check archived counts against edition 1 and verify that
  gains minus losses equal the reduction in exposure. Do not rank
  desktop builds or estimate latency from this shared-load run.

## Reproduction

From the repository root with installed dependencies and verified model
files, in a fresh ignored directory, run the following. Preserve the
recorder logs on the host. A run uses six processes with two sessions
each, alternating inference between the two engines. Each of the 72
tasks covers 420 inputs. Keep each run name exclusive to one coordinator.
After interruption check that the previous processes have stopped
before resuming with the same name and identical settings.

```sh
mkdir -p .benchmark
mkdir .benchmark/edition1
git archive 0a5c22dbf27923ee7aab522ddc32405c1c84a893 src/core leshy.config.ts scripts/benchmark scripts/spike package-lock.json | tar -xf - -C .benchmark/edition1
LESHY_LOAD=shared LESHY_RUN=e2-bridge node --import ./scripts/record-timing.ts scripts/edition2/bridge.ts bridge
```

Return only the aggregate `.benchmark/edition2/bridge/report.json`.
Keep the local synthetic ranges and digests for verification. The
harness checks the archived tree and data before loading the models.
