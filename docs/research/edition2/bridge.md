# Benchmark edition 2 · Comparing both engines on Ryzen

**A cross-machine comparison would reverse the conclusion for GLiNER
Multi PII.** On the 600 documents from December 17, the published
M1 Pro pipeline fully covered 598 of 810 mentions. The current native
Ryzen pipeline covered 486. That looks like a loss of 112. With the
old engine on that same Ryzen the starting count was 440, so the
engine change gained 46. On the Mac the same comparison gained 48.
See the [runtime experiment](README.md) for the numerical difference.

The [Ryzen report](bridge.json) contains two separate regression sets,
each run through the eleven original model adapters and rules alone.
All 72 tasks finished. On Ryzen, switching engines left every list of
accepted model ranges and scores unchanged. The final output changed
after those predictions entered Leshy. No previously covered marked
UTF-16 unit became exposed in either set. This checks only annotated
source positions on familiar examples. It does not certify the text
as safe to export or establish performance on independent incidents.

## Reading the tables

**Archive changes** counts documents whose final typed source ranges
differ between the December M1 Pro archive and the old engine on Ryzen.
The arrows compare **old → current on Ryzen**. Extra units count
unmarked UTF-16 units replaced, including in positive examples. Text
changes count documents whose literal results changed between the two
Ryzen engines. The same cases recur across rows. The [checks](../../../tests/edition2-bridge.test.ts)
verify identities, the archive totals, denominators and both directions
of the coverage changes. All runs used shared load. No speed estimates
come from this study.

### December 17 set · 600 documents, 810 mentions, 180 controls

| Adapter          | Archive changes | Fully covered | Whole misses | Control alarms | Extra units | Text changes |
| ---------------- | --------------: | ------------: | -----------: | -------------: | ----------: | -----------: |
| rules            |               0 |     285 → 342 |    523 → 466 |          0 → 0 |     20 → 20 |           57 |
| gliner-x-small   |               8 |     739 → 775 |        1 → 0 |        96 → 67 | 2702 → 2351 |           71 |
| pii-small        |               0 |     661 → 704 |      93 → 76 |        60 → 30 |   874 → 717 |           79 |
| pii-large        |               0 |     670 → 710 |     123 → 88 |        48 → 40 | 1384 → 1350 |           49 |
| baltic           |              17 |     706 → 749 |      20 → 11 |        90 → 90 | 2139 → 2133 |           57 |
| pii-nano         |               0 |     659 → 697 |     100 → 82 |        77 → 51 | 1344 → 1210 |           82 |
| pii-medium       |               0 |     668 → 710 |     122 → 91 |        36 → 30 | 1112 → 1091 |           53 |
| nym-small        |               0 |     784 → 784 |      10 → 10 |        20 → 20 |   394 → 377 |           17 |
| nym              |               0 |     790 → 795 |        7 → 6 |          0 → 0 |     99 → 84 |           13 |
| gliner-multi-pii |             402 |     440 → 486 |    324 → 292 |        81 → 77 | 5148 → 4899 |          104 |
| multilang        |              53 |     536 → 635 |      56 → 42 |        15 → 15 |   252 → 264 |          139 |
| privacy          |               0 |     678 → 730 |      66 → 40 |        10 → 10 |   676 → 670 |           59 |

GLiNER X-Small fully covered 36 additional mentions and left some
marked text visible in 35 documents, down from 71. It changed 29 fewer
controls. Nym Small changed 17 outputs and replaced 17 fewer unmarked
units while its full coverage and whole misses stayed fixed. Multilang
gained coverage but replaced 12 more unmarked units. These rows use
the historical adapters and cutoffs. The desktop and demo workers
require their own comparison.

### Earlier set · 1,920 documents, 2,760 mentions, 360 controls

| Adapter          | Archive changes | Fully covered | Whole misses | Control alarms | Extra units | Text changes |
| ---------------- | --------------: | ------------: | -----------: | -------------: | ----------: | -----------: |
| rules            |               0 |   1935 → 2073 |    824 → 686 |          0 → 0 |       4 → 4 |          138 |
| gliner-x-small   |               6 |   2674 → 2674 |        0 → 0 |          0 → 0 |   925 → 925 |            2 |
| pii-small        |               0 |   2522 → 2559 |    154 → 125 |        89 → 89 |   783 → 780 |           43 |
| pii-large        |               0 |   2583 → 2599 |    123 → 113 |          1 → 1 |   209 → 194 |           45 |
| baltic           |              18 |   2528 → 2560 |      49 → 27 |         12 → 0 |   436 → 332 |           66 |
| pii-nano         |               0 |   2498 → 2559 |    152 → 105 |        15 → 15 |   843 → 821 |           81 |
| pii-medium       |               0 |   2554 → 2577 |    162 → 145 |          0 → 0 |   171 → 168 |           50 |
| nym-small        |               0 |   2695 → 2725 |       31 → 2 |          0 → 0 |   220 → 220 |           38 |
| nym              |               0 |   2727 → 2740 |       16 → 4 |          0 → 0 |     50 → 50 |           17 |
| gliner-multi-pii |             134 |   1935 → 2073 |    824 → 686 |          0 → 0 |       4 → 4 |          138 |
| multilang        |              42 |   2323 → 2465 |     113 → 39 |          5 → 0 |  993 → 1049 |          310 |
| privacy          |               0 |   2476 → 2538 |    217 → 158 |          0 → 0 |   760 → 745 |           65 |

The earlier GLiNER thresholds matter. On Ryzen, Multi PII produced
no accepted model spans on this set. Its final coverage came from the
rules. On the 600-case set with the lower floor, the same native
model proposed replacements on every clean control before resolution.
Both data and cutoffs changed between sets. This comparison cannot
attribute the difference to the floor alone. Nym Small went from
31 whole misses to two here, while its count remained ten on the
600-case set. Keep both sets visible.

## Frozen protocol

Run the [archived comparison](../../../scripts/edition2/bridge.ts) on the
Ryzen 9 5950X with native ONNX Runtime 1.27.0, Node 24.18.0, two intra-op
threads and one inter-op thread per session. Use the original verified
assets for all eleven models and include rules alone. The unsigned
encoding diagnostic is excluded. No recalibration or detector changes.

### Fixed comparisons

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

## Additional archive check on the M1 Pro

As a check on the session wrapper and the historical cutoffs, a
[separate serial replay](arm-replay.json) reproduced all 600 archived
GLiNER Multi PII proposal lists and final ranges, and all 2,520
rules-only final range lists. These are Apple M1 Pro results. The
current engine on that Mac fully covered 646 of the 810 mentions
with Multi PII, up from 598. The count of whole misses fell from
195 to 153 and false alarms stayed at 20 of 180. The larger Ryzen
experiment is the source for edition 2 historical comparisons.

To reproduce the check, prepare the same old tree and run the jobs
below one at a time. The standalone job mode uses one process and the
coordinator's partition format. The [verifier](../../../scripts/edition2/replay-check.ts)
checks the partition digests and case order before comparing every
archived list. The second Multi PII partition also computes the next
240 examples, which fall outside this check.

```sh
for part in 0 1 2 3 4 5; do
  LESHY_LOAD=shared LESHY_RUN=e2-local-rules-$part node --import ./scripts/record-timing.ts scripts/edition2/bridge.ts mac-replay rules "$part" || break
done
for part in 0 1; do
  LESHY_LOAD=shared LESHY_RUN=e2-local-gliner-$part node --import ./scripts/record-timing.ts scripts/edition2/bridge.ts mac-replay gliner-multi-pii "$part" || break
done
node scripts/edition2/replay-check.ts mac-replay
```
