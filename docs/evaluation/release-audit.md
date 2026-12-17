# Detection and export review

The December 2026 release reviews checked the text a user could copy, including
cases where a detector found a value but the replacement still exposed it. The
reviews also checked whether a previous document could be exported during a new
scan. All examples used synthetic data.

## Run the regression checks

After [setup](../../README.md#run-locally), run the following from the root.

```sh
npm run test
npm run spike
node scripts/benchmark/release-probes.ts
```

The [probe runner](../../scripts/benchmark/release-probes.ts) checks three sets.
The counts below were verified against the engine at `0d573b4`.

| Set                                                           | What the runner checks                                                                                                                     | Result                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| [61 regressions](../../tests/fixtures/release.ts)             | Rules alone and with GLiNER. No marked fragment may remain anywhere, no replacement may equal its source, and JSON cases must still parse. | Both runs passed.                                  |
| [212 coverage cases](../../tests/fixtures/coverage.ts)        | With GLiNER, no marked fragment may remain. Unit tests cover rules alone.                                                                  | All passed.                                        |
| [100 clean documents](../../tests/fixtures/cleanDocuments.ts) | Count documents changed and print the model-backed replacements for inspection.                                                            | Rules changed 1 document. With GLiNER, 14 changed. |

The first two sets can fail the command. The clean set reports false positives
without failing it. The larger [benchmark](README.md) measures source coverage
across repeated occurrences. It doesn't inspect the final replacement strings.

## Changes measured on the same benchmark

The [model comparison](README.md) recorded the baseline at `2c2cc99`. The
first retest used `c2ce5ac`. The second review recorded results at `38b0c99`
after changes to the rules and the treatment of weak model predictions.

| Measure                                  | Baseline | First retest | Second review |
| ---------------------------------------- | -------: | -----------: | ------------: |
| Full occurrences out of 2,760            |    2,532 |        2,674 |         2,674 |
| Characters replaced outside marked spans |    4,864 |        2,019 |           904 |
| Clean documents changed out of 360       |      202 |            0 |             0 |

At the first retest, 86 occurrences still had partial coverage and none were
missed entirely. Of the 436 exposed characters, most came from conjunctions
and punctuation. In 84 occurrences the only remaining words were `and` or
`und`. One organization retained `Gruppe` and one name retained whitespace.
The separate clean-document set above shows why zero false alarms on the
benchmark templates doesn't imply zero false alarms on new documents.

## What the first review found

All 61 original reproductions left a marked fragment in the output at `2c2cc99`,
even though the model spike passed. The [fixtures](../../tests/fixtures/release.ts)
preserve the individual examples. The main failures involved these operations.

- **Generating replacements.** A phone number in full-width digits could pass
  through unchanged and still count as replaced. The [engine](../../src/core/engine.ts)
  now validates the final candidate and fails the scan if even the fallback is unsafe.
- **Preserving values.** An email under `id`, a real locally administered MAC
  or a name beside a protected IP could escape redaction. [Preservation](../adr/0004-preserve-vs-redact.md)
  now checks the qualifying range and keeps neighboring text eligible.
- **Reading fields.** Arrays, embedded log messages, escaped mailboxes, SQL,
  table columns and sibling labels lost field context. The [scanners](../adr/0003-format-handling.md)
  recover source ranges for common layouts. Unusual layouts still need review.
- **Exporting the current document.** A late worker response or clipboard write
  could expose an older result or clear newer input. A suggested filename could
  include identifying text. [Session tests](../../tests/session.test.ts) exercise
  revisions and failed jobs. [File tests](../../tests/files.test.ts) cover neutral
  filenames.

The first retest included Chromium and a local macOS Electron build. The tests
intercepted clipboard writes and downloads. They exercised manual corrections,
shortcuts during delayed or failed file switches and, in Chromium, a first
load without the model. The Electron test caught a WebGPU session that started
but missed both test names. See [runtime selection](../adr/0006-stack-toolchain.md#model-runtime).
These runs didn't verify signed installers or the system clipboard.

## Second review, December 17

The second review compared `f16ac4f` with `38b0c99`. The exploratory set included
vendor keys, printed objects, tables, SQL, markup, encoded text, names, addresses,
network data and national IDs. The full exploratory set isn't part of the
regression runner.

| Cases retaining sensitive text            | Before | After |
| ----------------------------------------- | -----: | ----: |
| 509 probes, rules only                    |    374 |    53 |
| Same probes with GLiNER                   |    163 |    20 |
| Same probes between log lines with GLiNER |    202 |    20 |
| 40 follow-up cases, rules only            |     23 |    17 |
| Same follow-up cases with GLiNER          |      3 |     0 |

The rules were developed against the 509 probes. One login rule also used
the follow-up cases. The remaining 20 included nine opt-in personal traits,
invalid or reserved numbers, a login under `user_id`, a plain `fingerprint`
and a bank identifier. Review these fields when sharing logs.

The review also measured unwanted changes on 100 clean documents in five
groups of 20. The model-backed pipeline changed 77 before and 14 after.
Word lists tuned on the first 60 documents helped little on the fourth group.
Requiring stronger evidence for isolated organizations and addresses reduced
unwanted replacements. On the final group, held back from tuning, the count
fell from 13 to 6.

A follow-up at `1b710f5` included a manual Chromium check of progress,
review controls, both themes and settings. It didn't rerun Playwright.
