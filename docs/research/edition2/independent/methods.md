# Independent panel · Methods and reproduction

This is session 1 of [Benchmark Edition 2](../../benchmark-refresh.md).
It compares the current resolver with the original edition 1 adapters
on new, independently written synthetic material. It cannot measure
a shipping app's latency, general population risk or legal anonymity.

## Order and independence

- Three separate author sessions without conversation history received
  the same [brief](brief.txt), different IDs and balanced assignments.
  They were instructed to read only the brief and their own file. They
  shared the workspace and model family. This was procedural separation,
  without filesystem isolation. They returned metadata only.
- Commit `11b35c4` froze the [analysis protocol](protocol.md).
  Commit `e31fa2c` froze the executable analysis before the coordinator
  read the cases. Validation generated the source text and offsets from
  inline annotations. Commit `8c147e7` froze the [fixtures](../../../../scripts/edition2/panel/fixtures/)
  and [manifest](../../../../scripts/edition2/panel/manifest.json) before
  evaluation. The coordinator checked the authors' byte hashes, reviewed
  synthetic material, formatted JSON and checked deep equality after
  formatting. No case, label or text was corrected or dropped.
- Original author returns before whitespace formatting were as follows.
  The manifest records the actual formatted file hashes for reproduction.

| Author | Bytes | SHA-256                                                            |
| ------ | ----: | ------------------------------------------------------------------ |
| a      | 12346 | `06af73577d81e9dc28454cee9c8157213654a0c43950cdd4af9b74b5ad5c5d2c` |
| b      | 11152 | `fb7e7757a76bdfda813b6b537a782cd14e9cd24a1e76e0a85a3091e8c8874ede` |
| c      | 11132 | `aae24647ea81adb23133229b491a23b27795f07b1da74f2265c852d290687414` |

## Denominators

Each author contributed 32 pairs. Each of eight incident families has
four pairs per language. The following counts are sensitive occurrences
on the positive side before rendering. Repeats count separately.

| Language | Pairs | Clear people | Clear organizations | Clear addresses | All clear |
| -------- | ----: | -----------: | ------------------: | --------------: | --------: |
| English  |    32 |           30 |                  21 |               8 |        59 |
| German   |    32 |           21 |                   8 |              12 |        41 |
| Polish   |    32 |           14 |                  15 |              10 |        39 |
| Total    |    96 |           65 |                  44 |              30 |       139 |

Ten additional ambiguous occurrences (five people and five organizations)
are scored separately. The authors marked 152 technical strings in
positives and 202 in controls. Technical marks are selective and vary
in length. The 12 repeated-reference incidents supply explicit
co-reference tests. Synthetic terms recur across authors and locales,
including similar English compound surnames. Each language contains
different cases, so differences between languages also reflect case
mix. The control is a technical counterpart to the positive and can differ
by more than one token.

The [renderer](../../../../scripts/edition2/panel/input.ts) creates five
versions of each side. Plain, whole-block and individually highlighted
inputs go to 16 tracks, comprising rules, eleven native models and four
WebAssembly checks. Early and late placements use 44 deterministic
trace lines with 3 lines on the short side. The trace still exceeds
one GLiNER window after compression. Only rules and both GLiNER models
on both backends receive them. The nine single-window native models
and two single-window WebAssembly tracks each exclude 384 long inputs
by design. Results span 58 track and presentation combinations and
11,136 scheduled requests. There are only 96 authored pairs.

## Reproduction on shakuras

Use a clean checkout of `8c147e7` and the [worker setup](../../worker.md)
to install the pinned Node environment and verified model assets.
The research worker ran in a verified build under the checkout at
`0740c6e` with the same worker source hash as the [historical run](../bridge.md).
The source, panel and harness hashes identify the code that actually
ran. Linux x64 and a Ryzen 9 5950X are required for the coordinator.
It checks for 12 available logical processors and at least 18 GiB of
available memory. No quiet performance claims are made.

```sh
node scripts/edition2/panel/run.ts manifest | diff - scripts/edition2/panel/manifest.json
LESHY_LOAD=shared LESHY_RUN=e2-independent node --import ./scripts/record-timing.ts scripts/edition2/panel/run.ts independent
LESHY_LOAD=shared node scripts/edition2/panel/run.ts independent verify
```

Use a fresh name instead of `independent` for a new run. Keep one
coordinator per name. The six workers each run a fresh process per
task, with 16 short tasks and 20 long tasks. After a disconnect,
confirm all processes have stopped before resuming the same command.
Completed tasks are checksummed against the inputs, task, hardware and
source. An invalid checkpoint fails verification. The final command
re-aggregates every task and compares the entire report without
repeating inference. No fallback is allowed. Only expected alignment
or context-limit errors may enter the support counts.

Keep the per-input scores on the originating host. The only result
needed by the coordinator is the gzip-compressed contents of
`.benchmark/edition2/independent/report.json`. On the reporting revision,
run `node scripts/edition2/panel-export.ts --check` to validate the
archived output and compare the four regenerated tables byte for
byte. Running without the flag generates ignored working copies in
`.benchmark/edition2/exports/`.

## Reading the aggregate tables

All CSVs use the track identifiers in the [adapter registry](../../../../scripts/benchmark/v1/models.ts).
The `wasm-` prefix denotes single-threaded WebAssembly in Node. The
`rules` track has no model. Use the same view and support definition
for comparisons.

- **scores.csv** has two rows per track and view. `all` includes each
  successful side even if its counterpart failed. `common` retains
  only incidents with both sides successful across all scheduled
  tracks for that view. `wholeLower` and `wholeUpper` include zero
  and all omitted clear mentions as misses respectively. They are
  identification bounds, not confidence intervals. `rawAlarms` counts
  clean documents receiving proposals. `alarms` counts literal changes
  to clean input. `unsafe` counts positives with any clear letter
  or number uncovered at its annotated position. `literal` searches
  anywhere in output after stripping the renderer's two escape codes.
  Each repeated target is checked separately. Neither counter detects
  all possible disclosures.
- **transitions.csv** includes both ambiguous and clear totals and
  separate role, locale and family slices of clear occurrences. The
  nine cells use w for whole miss, p for partial and f for full.
  The first letter is the model state, the second is final coverage.
  For example, `fw` is a fully covered proposal that became completely
  exposed. For rules, every mark starts in w. `gained` and `lost`
  count newly covered and uncovered letters or numbers, including
  changes within partials. `extra` in the scores file instead counts
  unmarked UTF-16 units on positives, excluding injected styles.
  Actual and predicted entity types need not agree for coverage.
- **support.csv** breaks out eligible sides, failures, omitted clear
  mentions, unsafe positives and changed controls by family and
  language. Both groups describe the same inputs. Count only one
  grouping when totaling them. Predeclared long exclusions have
  no rows. Do not treat missing rows as zero errors.
- **contrasts.csv** reports paired differences as track minus
  reference. `plain` means plain input for that track. `native`
  means the same model on the same view with the native runtime.
  The GLiNER X-Small reference compares the two native small models
  on plain inputs. Positive `mean` means more whole misses per
  incident (the fraction of its clear marks missed) or more controls
  changed. Values are fractions. `lower` and `upper` are percentile
  endpoints. Omission columns are the minimum and maximum of all
  leave-one-group-out means. Empty means unavailable. Incident and
  position counts are repeated on both endpoint rows. Helped and
  harmed refer to letter and number coverage alone. Mixed incidents
  both gain and lose positions. Unchanged coverage can still produce
  a different pseudonym. `changedPositiveText` is available only for
  same-input backend contrasts.

The [scorer](../../../../scripts/edition2/panel/score.ts) counts a
technical mark as damaged if any replacement touches it. For exact
repeated references it compares replacement strings only when all
occurrences have exactly matching boundaries. It does not assess
whether two aliases retain the same link, whether a reviewed
correction persists, or whether the result parses. Test these separately
in the shipping applications.

## Supplemental verification on the worker

The worker reconstructed the report from 36 checkpoints. The report
digest was `86adad1c3fab855683abdfe6866498cb45c359a888438863355b7bce2f8829dc`.
The SHA-256 of the transferred gzip was
`5578e178302f9e0ef3b1bf83c28f895df522b07e73270e191c0edcb81072d159`.
This verifies aggregation and transport. Inference ran once per request.

After the primary analysis, a separate Python count on the same host
checked the plain track checkpoints for GLiNER X-Small and Nym Small.
For each target without the ambiguity flag, classify the stored bit
strings by testing whether the set of digits is just zero, both digits,
or just one. In whole, partial, full order, GLiNER went from
(2, 15, 122) to (1, 1, 137) and Nym went from (0, 5, 134) to
(2, 3, 134). Every full-to-whole transition involved an organization.
Pairing the two clean change flags by index found 65 GLiNER-only,
zero Nym-only, three shared and 28 unchanged. The only nonzero
inconsistency count was on the positive side of Newmean Nano with
whole-block styling.

For each historical Nym adapter we independently repeated the
[token cursor check](../../../../scripts/benchmark/v1/inference.ts)
without loading a model. Use the pinned tokenizer on both sides of
all 96 pairs for plain, block and target presentations. In the
`nymTokens` loop inspect the code unit at the source cursor immediately
before each mismatch. Count premature ends separately. Each adapter
had zero plain failures and 192 mismatches at U+001B in each colored
view. There were no premature ends or disagreements with the failure
flags. This check locates the incompatibility. It cannot say what
an adapter with a different alignment procedure would predict.
