# Timestamped events, readings and speakers

We compared the shared engine at `bd88733` and `598658a`. On 4,800
reserved synthetic documents, desktop GLiNER X-Small changed 148 of
1,704 clean documents, down from 716. The Newmean Small demo changed
123, down from 721. Both covered every annotated letter and digit in
the other 3,096 documents. The desktop left 16 combining marks exposed.

[Paired results](timestamped-logs.csv) · [Built workers](renderer.csv) · [Company name collisions](log-collisions.csv)

## What changes the decision

- A dated or fractional timestamp can introduce a speaker. Leshy looks for
  a known name, a first-person message or a reply addressing the speaker
  by name. A support role on the next line also occurs after system events.
- An operation and its outcome can form a complete heading or the text
  of a speaker's message. The [filter](../../src/core/detect/statusMessages.ts)
  checks the phrase boundaries and looks for corroborating uses elsewhere
  in the document before dropping detections.
- `19:45 Max Power: 12 kW` has a value and unit consistent with a power
  reading. An incompatible unit, a personal request, a direct greeting
  such as `Agent: Hi Max!`, or a matching company field can change that
  decision. A real user can still have a display name identical to a
  reading and send a message consisting of a compatible measurement.
- The [repeat matcher](../../src/core/detect/names.ts) checks declared
  trading names across case and Unicode normalization differences. It
  retains the original UTF-16 offsets. Even everyday words can repeat
  a declared name in the heading after a timestamp.

Model files, thresholds, salt derivation and Faker are unchanged.
**Replacement values can change** when the detector selects a different
source span. For example, `07:10 INFO Nina Fox: ready` now keeps `INFO`
and derives a replacement for `Nina Fox` alone.

## Reserved cases

Both generators had separate development and confirmation inputs. We
fixed the engine before comparing confirmation outcomes. The generators
reuse layouts, language patterns and some vocabulary. They test specific
interactions and cannot estimate the prevalence of errors in real logs.

| WebAssembly pipeline and suite | Clean cases | False alarms | Sensitive cases | Unsafe documents | Extra units masked |
| ------------------------------ | ----------: | -----------: | --------------: | ---------------: | -----------------: |
| Desktop, timeline              |       1,512 |    610 → 148 |           2,520 |          115 → 0 |     17,313 → 4,035 |
| Desktop, readings              |         192 |      106 → 0 |             576 |           67 → 0 |        2,491 → 195 |
| Demo, timeline                 |       1,512 |    607 → 122 |           2,520 |          489 → 0 |     16,959 → 3,054 |
| Demo, readings                 |         192 |      114 → 1 |             576 |           89 → 0 |        2,782 → 193 |

[Timeline](../../scripts/studies/timeline.ts) varies seven languages,
six timestamp formats, case and accents. The same position can hold
an event, a speaker or a declared business. Some details contain a
separate name. [Readings](../../scripts/studies/readings.ts) switches
between measurements, invented display names and organizations. Some
handles would be unusual legal names.

A false alarm means the engine changed a document with no marked
identities. Extra units count UTF-16 code units masked outside the
annotations on all inputs. The [scorer](../../scripts/climb/score.ts)
counts a document as unsafe when meaningful letters or digits survive.
It also checks whether an entire value reappears in the output.
On the desktop, the 16 remaining uncovered units were combining marks
in 16 timeline documents. To check this distinction, subtract the union
of the replacement source intervals from each gold interval and count
the remaining characters matching `/\p{M}/u`. No letters or digits
survived there. A correct type and exact replacement bounds are separate
requirements, measured by `inexact`.

The four complete result digests from Electron and Chromium match
single-threaded WebAssembly in Node. Native desktop inference produced
different replacement spans from Electron on 37 timeline and 11 readings
documents. On timeline, switching from native to Electron added six
alarms and cleared two. Native Newmean matched the demo on both suites.
The before and after comparisons above hold the backend fixed.

## Regression checks

The 47 [earlier suites](precision.md) contributed 373,421 cases per
backend. We verified all 235 earlier result hashes, input hashes and
prediction hashes against that study before interpreting the changes.
These are reused regression cases. They include 79,297 clean inputs.

| WebAssembly pipeline | Clean documents changed | Unsafe documents | Previously covered units lost | Visible units restored |
| -------------------- | ----------------------: | ---------------: | ----------------------------: | ---------------------: |
| Desktop              |         19,702 → 19,509 |  22,287 → 22,287 |                             0 |                 14,617 |
| Demo                 |         11,692 → 11,519 |  58,962 → 58,962 |                             0 |                 15,127 |

The older `clocks-confirm` suite accounted for 190 of the 193 desktop
alarms cleared and all 173 on the demo. Desktop still changed 377 of
its 2,016 clean cases and the demo changed 270. Relative to the earlier
study's **starting** engine at `042fbd5`, 22 desktop and 72 demo cases
still had alarms that the older engine avoided. Repeat the command below
with that earlier baseline and `clocks-confirm` to check `newAlarms`.
The original 600-document benchmark edition produced identical result
hashes before and after this session on all five backends.

Including the two new development and two confirmation suites gives
383,021 cases per backend, or 1,915,105 paired comparisons. These
are correlated tests of synthetic inputs. Across all five backends
we found zero newly unsafe cases, zero newly changed clean documents
and no loss of coverage at previously masked annotated offsets. The
[paired comparison](../../scripts/studies/coverage-delta.ts) checks
each offset independently, so a newly covered name cannot compensate
for an exposed name elsewhere. Cases with only forbidden fragments
contribute integrity checks instead of offset counts.

We also ran a [separate study](log-collisions.csv) after freezing
the engine. It deliberately assigns different meanings to identical
inputs. Including it in those totals would count the same predictions
twice and conflate two definitions of correct behavior. See the
[notebook](observations.md#the-same-log-line-can-be-a-measurement-or-a-trading-name)
for that trade-off.

## Reproduction

Use the [local model setup](shipping.md#reproduction), pinned Node
and the [runner](../../scripts/studies/paired.ts) from `63d84a6`.
The engine comparison uses the same predictions on both sides. During
development we cached predictions and verified their digests on replay.

```sh
for rev in bd88733 598658a; do
  dir=".benchmark/logs-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
done
LESHY_LOAD=unknown LESHY_RUN=logs-wasm-timeline-confirm \
  node --import ./scripts/record-timing.ts scripts/studies/paired.ts \
  wasm timeline-confirm .benchmark/logs-bd88733 .benchmark/logs-598658a
```

Substitute any backend and suite from the CSV and change the run ID.
Check the counts under `before`, `after` and `changes` plus the four
digests. See the [earlier comparison](precision.md) for the column
definitions. A fresh run reproduced all 41 fields for each of five
rows. We checked `readings-confirm` with `rules`, `wasm` and `demo`,
and `timeline-confirm` with `desktop` and `demo-wasm`.

The additional collision study uses the same command with
`collisions-rotated`, `collisions-shared` and `collisions-alias`.
The last two score identical input bytes under different assumptions.

For renderer checks, build the app at `63d84a6` with `npm run desktop:build`
and `npm run demo:build` after the [renderer setup](../development.md#test-the-renderer).
Run the following command using each of `desktop` and `demo` with
`--timeline-confirm` and `--readings-confirm`, changing the run ID.

```sh
unset ELECTRON_RUN_AS_NODE
LESHY_LOAD=unknown LESHY_RUN=logs-desktop-timeline-confirm \
  node --import ./scripts/record-timing.ts e2e/renderer-study.ts desktop --timeline-confirm
```

The [timing protocol](timing.md) classifies these overlapping runs as
shared. We drew no conclusions about interactive speed.
