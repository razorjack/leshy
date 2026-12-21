# Edition 2 · Performance on the Ryzen 9 5950X

**Nym Small had lower median latency in all four desktop workloads. GLiNER
X-Small started faster and handled one particular edit much faster.** In
96 long logs, changing the first word from `TRACE` to `DEBUG` took GLiNER
about 188 ms and Nym about 500 ms. The same worker that won this edit lost
on the other four revisions of every log, including undo. Both runs agreed.

Keep GLiNER as the desktop default for now. In the [correctness replay](application.md),
GLiNER fully covered the central name on all 576 requests. Nym missed it
entirely on six sequences across all six steps and covered it only partially
on another 123 requests. Latency alone cannot settle that trade-off.

## Worker round trips

Each cell gives pass A / pass B, in milliseconds. Pass B reversed job
order. We measured the time from sending a request to receiving the result
after worker warmup. This includes message copying and excludes editor
debounce, application launch and downloading files. The plain and log
workloads reset the worker cache between requests. Each log view places
the same incidents at a different point in synthetic diagnostic text.

| Worker                         | Plain (192) | Early log (192) | Late log (192) | Edit sequences (576) |
| ------------------------------ | ----------: | --------------: | -------------: | -------------------: |
| Desktop GLiNER X-Small         | 20.9 / 20.9 |       260 / 269 |      263 / 268 |            634 / 625 |
| Experimental desktop Nym Small | 17.9 / 18.2 |       219 / 223 |      220 / 220 |            410 / 420 |
| Browser demo Newmean Small     | 28.9 / 30.3 |       277 / 283 |      277 / 278 |            843 / 843 |

These are nearest-rank medians. The [worker table](timing-workers.csv)
also gives p95, p99 and each startup sample. On plain text Nym had
the lower median and the higher p95 in both passes. The p95 gaps
were small and varied between runs. Nym took 2.27–2.37 seconds to reach
ready, GLiNER 2.10–2.23 and the demo 0.35–0.37. These are fresh workers
including the startup probe, with OS caches left intact. The demo page
had already loaded its example in a separate worker.

Electron 44.12.2 used six configured WebAssembly threads for each
desktop worker. Headless Chromium 153.0.8010.12 used one for the demo.
The demo comparison changes the browser, model and execution settings
together. **Renderer memory is unavailable for all 24 jobs.** The
process scan returned no readings. Driver RSS cannot fill this gap.

## Which edits were fast?

The 96 scripts use 16 names at six positions. Each script starts with a
fresh cache. Subsequent requests reuse the preceding request's windows.
Rows are in execution order. Each median covers 96 requests per pass.

| Step                                    | GLiNER ms A / B | Nym ms A / B | Faster on all 96 in both passes |
| --------------------------------------- | --------------: | -----------: | ------------------------------- |
| Original, `TRACE`                       |       642 / 633 |    512 / 522 | Nym                             |
| Replace with `DEBUG`, same width        |       188 / 187 |    500 / 509 | GLiNER                          |
| Add ten spaces                          |       189 / 187 |    121 / 123 | Nym                             |
| Set header to `TRACE a`, restore width  |       641 / 636 |    120 / 124 | Nym                             |
| Set header to `TRACE a b c d e f g h i` |       646 / 639 |    502 / 508 | Nym                             |
| Undo to original                        |       642 / 628 |    506 / 513 | Nym                             |

Excluding initial requests, Nym was faster on 384 of 480 revisions in
each pass. The median of the **paired** differences (GLiNER minus Nym)
was 125 ms in A and 104 ms in B. Subtracting the two separate medians
would give 232 and 213 ms. Different requests occupy the middle of
each distribution. Use [paired differences](timing-pairs.csv) to describe
the same edit and [per-stage distributions](timing-edits.csv) to show
the effect of the workload mix. The scripts repeat the same edits and
names. Their proportions do not estimate how people edit logs.

A [separate replay](../../research/observations.md#equal-width-edits-can-reverse-window-reuse)
on Voidray showed how the two window caches respond to equal-width edits.
It counted calls with stubbed inference and contributed no timing samples.

## Native adapters

The [native table](timing-native.csv) covers all eleven adapters and
rules alone on the [94 complete plain pairs](README.md). Each process
loaded once, warmed on eight requests and timed 188. Node 24.18.0 used
ONNX Runtime 1.27.0 with two intra-op threads and one inter-op thread.
Peak RSS includes the harness. The table records the high-water mark
before load separately. Neither value measures renderer memory.

Newmean Small and Nano exchanged places. Small's median went from 4.72
to 5.57 ms and Nano's from 4.92 to 5.27 ms. Small and Large ran soon
after a failed idle check in B. Both passed their own checks, but the
recorder saw more aggregate CPU activity than in A. The counters cannot
identify the cause. Repeat before ranking close adapters. These native
runs use different inputs, integrations and parallelism from the workers.

## Evidence

All timings came from **shakuras, AMD Ryzen 9 5950X, 16 cores, 32 threads,
64 GB RAM, Linux x64** on December 21, 2026. All 4,512 native requests
matched their reference output hashes. All 24 worker batches (6,912
requests) matched their correctness digests. Both passes used the same
synthetic inputs. No durations were trimmed.

- [Measurement protocol and limitations](../../research/edition2/quiet.md)
- [Job conditions](timing-conditions.csv) and [ordered durations and recorder summaries](timing.json.gz)
- Run `node scripts/edition2/timing-export.ts` from the repository root
  to verify the archive, request order, conditions and five timing tables
  without loading a model. Add `--write` to regenerate the tables.
