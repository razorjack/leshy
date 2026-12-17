# PII review for the first release

## Second review, 2026-12-17

A second search for gaps used 509 new probes: vendor keys, field names, printed objects,
tables, SQL, markup, encoded text, names, addresses, network data and national ids. Each was
tried alone, and the model was also tried on the same probe between ordinary log lines.
Every number below compares `f16ac4f` with this branch.

| Measure                                            | Before | After |
| -------------------------------------------------- | -----: | ----: |
| Probes that leaked, rules only, of 509             |    374 |    53 |
| Probes that leaked, with the model, of 509         |    163 |    20 |
| Same probes between log lines, with the model      |    202 |    20 |
| Unseen cases that leaked, rules only, of 40        |     23 |    17 |
| Unseen cases that leaked, with the model, of 40    |      3 |     0 |
| Clean documents changed, with the model, of 100    |     77 |    14 |
| Benchmark occurrences fully covered, of 2,760      |  2,674 | 2,674 |
| Benchmark characters replaced outside marked spans |  2,019 |   904 |
| Benchmark negative documents changed, of 360       |      0 |     0 |

The rules were written against the 509 probes, and the code-name lists were tuned on the first
60 clean documents, so those rows overstate the improvement on new text. The 40 unseen cases
were written after the rules. One login rule was added later because of them.

Clean documents were written in five sets of 20. The word lists did not generalise: the
fourth set changed in 16 documents when first measured, against 17 for `f16ac4f`. Model scores
did separate the two kinds. A guess now needs 0.5 for an organization and 0.4 for an address to
stand alone, and a weaker one counts only beside a confident hit. That halved the text
replaced by mistake and lost no benchmark occurrence. The fifth set was written after this
change and not used for tuning. It changed in 6 of 20 documents, against 13 for `f16ac4f`.
Typical leftovers are `BUILD SUCCESS` and `WebSocket`.

The remaining probes fall into three groups. Nine are the traits that are off by default.
Some hold values that cannot exist, such as a card number that fails its checksum or the
documentation NINO `QQ123456C`, which is also the range Leshy draws fakes from. The others are
choices: a login under `user_id` and a plain `fingerprint` stay readable for debugging, and a
BIC identifies a bank.

A lone first name before a colon is recognised from the first names bundled with Faker, and
a nickname only next to such a name. `Kasia: hej` alone still survives. A hostname is replaced
when it has a port, follows a connection phrase or sits under a host key, and then everywhere
else in the text. A host that appears only inside a URL stays, because most of those are the
application's own address.

A repetitive 124 KB log took 0.27 s in Node instead of about 13 s, because the model now
reads each log template once. Varied text gains nothing on the first scan. Before
that change a WebAssembly session with four threads needed about nine seconds for 12 KB, so
varied text of that size should still take about as long.

Run `node scripts/benchmark/release-probes.ts` to repeat the model-backed part that is kept in
the repository. The Playwright tests were not run for this review.
The production build was checked by hand in a Chromium browser with the model loaded: scan
progress, the review list, Copy and Save waiting for it, redaction without a second model
run, both themes, a 760 px window and the settings dialog with twelve countries.

## Retest after the fixes

All 61 [regression cases](../../tests/fixtures/release.ts) pass with rules alone and with the local GLiNER X-Small model. The [runner](../../scripts/benchmark/release-probes.ts) removes the markers before detection and fails if a marked fragment remains anywhere in the output, a replacement equals its source, or a JSON fixture becomes invalid. Run `node scripts/benchmark/release-probes.ts` after fetching the model. The [unit suite](../../tests/release.test.ts) also checks neighboring values, delimiters, identity consistency and preserve rules.

The same 1,920 synthetic documents gave these results with default settings and all three country packs.

| Measure                                  | Original (`2c2cc99`) | Retest (`c2ce5ac`) |
| ---------------------------------------- | -------------------: | -----------------: |
| Fully covered occurrences out of 2,760   |                2,532 |              2,674 |
| Partially covered occurrences            |                  220 |                 86 |
| Completely missed occurrences            |                    8 |                  0 |
| Characters left inside marked spans      |                1,547 |                436 |
| Characters replaced outside marked spans |                4,864 |              2,019 |
| Negative documents changed out of 360    |                  202 |                  0 |

I inspected the remaining uncovered text. In 84 occurrences the only words left were `and` or `und`, sometimes with punctuation and spaces. One organization retained `Gruppe` and one name retained whitespace. These results measure the templates used during development. They cannot establish recall on unseen logs. Review free text, ambiguous identifiers, partially masked email addresses and unusual record layouts before sharing. The record scanners recognize common layouts and the embedded scanner decodes up to two layers.

Copy and Save now require the current scan to finish. A model startup failure also requires review. The [session tests](../../tests/session.test.ts) cover late reads, failed jobs and clipboard completion. The [end-to-end tests](../../e2e/smoke.spec.ts) passed in Chromium and a local macOS Electron build, including manual corrections and shortcuts during a delayed and failed file switch. Clipboard writes and downloads were intercepted for those checks. Chromium also exercised first use without model access. The desktop test uses a local build, so it does not verify signed installers or other operating systems.

During desktop testing, WebGPU initialized successfully but missed both model-only names. Electron now uses WebAssembly. A synthetic inference check runs before accepting a model session. The desktop test verifies both names disappear from the actual output.

## Original findings at `2c2cc99`

The rest of this review records the failures and proposed corrections before implementation. At that revision, stale exports and unchanged replacements were release blockers.

I tested revision `2c2cc99` with Node 24.18.0, all three country packs, default settings and the local GLiNER X-Small model via the Node adapter. All inputs were synthetic. The UI findings below distinguish simulated I/O from code review. I did not test the installed desktop app or browser inference.

- `npm run spike` passed all 33 catch expectations and the preserve, output, idempotence and chunk checks.
- I reran the [benchmark corpus](../../scripts/benchmark/corpus.ts) through `scrub()` and reproduced the [published evaluation](README.md). Of 1,560 documents containing PII, 228 had incomplete source coverage. Of 360 negative documents, 202 had replacements. Both rates depend on the templates.
- I selected **61 small reproductions** from exploratory testing. Every case retained at least one marked fragment with the model on and with rules alone. These are known failures, including proposed coverage extensions. They are neither independent bugs nor a sample for estimating real-world recall.

## Fix before release

### 1. Export only the result of the current scan

I exercised the [session](../../src/state/session.svelte.ts) and [commands](../../src/lib/commands.svelte.ts) with a controllable worker promise, in-memory state, clipboard and download doubles. These are logic-level reproductions.

1. Scrub `name=Elena`, keep Elena, then click to scrub Elena again. Copy before the worker replies. The clipboard receives `name=Elena`. Reject that job and Copy still returns it.
2. Open `Maya-Farrow-1986-08-03.log` while the previous result is present. Save before completion. The previous text is downloaded as `Maya-Farrow-1986-08-03.scrubbed.log`. Even a successful scan leaves identifying details in the filename.
3. Keep Maya, use Copy and clear, then paste a new record containing Maya. The new job still receives `keep: ["Maya"]`. In a separate run, a pending clipboard success cleared newer input.

The [buttons](../../src/lib/components/OutputPane.svelte) and commands check only for nonempty output. Invalidate the result immediately on edits, file selection, settings changes and keep/restore, including the debounce interval. Assign one revision to input, settings, exceptions and file. Ignore late file reads and worker replies. Require a completed matching revision in a shared export function used by buttons, shortcuts and menu commands. Hide stale selectable output on failure. Clear only the revision actually copied. Reset exceptions on clear and document replacement, with explicit opt-in for reuse. Default to a neutral filename such as `scrubbed.log` with a known extension.

**Degraded mode and review.** By inspection, [worker startup failure](../../src/worker/detect.worker.ts) returns rules-only output with a footer warning. Disabling the model returns no warning. The existing evaluation found incomplete coverage in 1,080 of 1,560 positive documents with rules alone. Put the active mode beside Copy, name the affected categories including organizations, and require acknowledgment after an unexpected fallback. Let users select missed text and redact it everywhere for this document. Today a click can exempt a detection, but correcting a miss requires editing the input or configuring a rule. Keep literal corrections in memory.

### 2. Never mark an unchanged value as scrubbed

`{"phone":"２０２５５５０１８３"}` returned byte-for-byte unchanged with **one replacement**. The [phone generator](../../src/core/generate/generators.ts) changes ASCII digits. After the initial attempt and eight retries, [generateFake](../../src/core/engine.ts) returns the last candidate even when invalid. A vanity number became `1-695-ELENACHO`. A partial `+49` match also counted as a replacement.

Return immediately on a valid candidate. On exhaustion use a deterministic, syntax-safe fallback or flag the result as incomplete and block standard export. Apply the same rule to collisions and forbidden characters. Normalize supported decimal digits with original offsets, and replace the whole value when its shape is unsupported. Test output equality, residual subscriber information and unchanged replacements separately. A nonempty span proves only that a detector ran.

### 3. Restrict preservation to the exact value that qualifies

| Reproduction                                                                                                                           | Cause and correction                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The same email changes under `email` and survives under `id`. A grouped phone survives under `user_id`, and an IP under `external_id`. | [db-ids](../../src/core/preserve.ts) protects arbitrary contents. Require an ID-like shape and expected context. Retain numeric database keys and known trace formats. Exclude email, IP and clear contact shapes from that rule. Keep the existing precedence tiers.                                    |
| `{"email":"elena.cho@mail.test, support@corp.example"}` survives intact. Reversing the order changes the outcome.                      | The merged field passes the loose fake-email test. Recognize a single complete generated token before merging. Split lists at known boundaries and protect only the matching member.                                                                                                                     |
| `{"full_name":"Elena Cho (192.0.2.1)"}` survives.                                                                                      | [outside](../../src/core/detect/resolve.ts) drops any intersecting span. Subtract protected ranges and resolve the remaining letters and digits. Test protected prefixes, suffixes and middle fragments, including explicit keeps.                                                                       |
| `02:42:ac:11:00:02` and `DA:91:0A:7C:3B:28` survive even under MAC keys.                                                               | The locally administered bit pattern is also used by real devices and virtual interfaces. It cannot establish that Leshy generated a value. Stop exempting the entire class. Define a narrower recognizable output convention or accept re-scrubbing ambiguous MACs and document the idempotence change. |
| In `{"ssn":"123456789, 219-09-9999"}` only the second SSN changes.                                                                     | [merge](../../src/core/detect/resolve.ts) shrinks the enclosing key span to a validated match. Preserve its exact extent, then scan remaining list members independently. Keep benign annotations like `(old)` intact.                                                                                   |

A reserved domain also cannot establish that the local part is synthetic. In a separate test, `Anna Kowalska` changed while `anna.kowalska@corp.example` survived. Treat ambiguous pre-masked inputs as a review case, especially when they match names elsewhere in the paste.

### 4. Carry field context to every value

The [key scanner](../../src/core/detect/keyContext.ts) consumes a quoted value in one match. It stops bare values at whitespace or commas and treats an opening bracket as part of a scalar. A nested object with ordinary quoted keys often works. Arrays, quoted payloads and flattened paths need different handling.

| Input family                                  | Observed surviving text                                                              | Suggested change                                                                                                                                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Phone and DOB arrays                          | Both quoted phones, the second numeric phone and both dates                          | Walk scalar siblings within a bounded list. Inherit the field type and retain quotes, commas and brackets.                                                                                                                           |
| GeoJSON                                       | `[-122.4194,37.7749]` became `[-105.6467,37.7749]`                                   | Treat coordinate pairs as a unit. Validate latitude and longitude separately and support nested point lists.                                                                                                                         |
| JSON containing logfmt, escaped JSON or a URL | `dob=1986-08-03 phone=2025550183` inside `message` survives intact                   | Rescan likely embedded payloads with depth and size limits. Use decoded text only for detection. Map hits back to original offsets and preserve surrounding escape syntax.                                                           |
| Encoded email                                 | `xx471%40mail.test`, `xx471\u0040mail.test`, `xx471&#64;mail.test`                   | Handle common percent, JSON and HTML escapes in the same offset-mapped pass. Test encoded separators and non-ASCII characters.                                                                                                       |
| Rails parameters and flattened fields         | `user[phone]`, `user%5Bdob%5D`, `user.dob`                                           | Match canonical leaf names after splitting brackets, dots, case transitions and separators. Retain the parent path for context.                                                                                                      |
| Labels and quoted literals                    | `Date of birth: 1986-08-03`, `Social Security Number: 123456789`, `last_name="Null"` | Match bounded multiword labels. Skip literal nulls and booleans only when unquoted. Protect actual bare literals from semantic guesses.                                                                                              |
| Dates written in words                        | `DOB: 15 March 1986` left `March 1986`                                               | Consume a complete date after a birth label and regenerate the month name too. Preserve unrelated timestamps.                                                                                                                        |
| Repeated phone, SSN or DOB in a note          | The keyed occurrence changes but its exact duplicate survives                        | Extend [repeat detection](../../src/core/detect/resolve.ts) to high-confidence long numeric values. Require context for ambiguous dates, short codes and generic numbers. Respect explicitly kept values and operational timestamps. |

Use small scanners over original ranges, consistent with [ADR-0003](../adr/0003-format-handling.md). Avoid serializing a parsed document back to text.

### 5. Close common structural gaps

| Finding                                                                                                                                               | Suggested change and negative control                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Payment for 4111111111111111.` is unchanged. IPv4 and IPv6 immediately before a period also survive, as does `client:2001:4860:4860::8888`.          | Distinguish sentence punctuation from a continuing numeric component in [card](../../src/core/detect/detectors/creditCard.ts) and [IP](../../src/core/detect/detectors/ip.ts) boundaries. Validate the candidate itself. Preserve versions, timestamps, ports and invalid dotted runs.                                    |
| `IBAN: PL61 1090 1014 0000 0712 1981 2874` changes only `PL61`. A lowercase German IBAN in prose survives. A keyed lowercase IBAN generated `deNaN…`. | [IBAN detection](../../src/core/detect/detectors/iban.ts) expects contiguous uppercase text. Normalize case and grouping before mod-97, constrain length, then restore separators. Give domestic account numbers a separate generator. `account_number="987654321"` kept its first two digits as a supposed country code. |
| `phone=+49 30 12345678` left the entire subscriber number. `Call 2025550183 or text 2025550123` survived.                                             | Extend [phone](../../src/core/detect/detectors/phone.ts) groups to common country layouts and nonbreaking spaces. Recognize compact numbers after call, SMS and contact cues. Cover extensions, `fax`, `msisdn` and `telNo`. Keep ordinary order numbers and trace IDs as controls.                                       |
| `zoë@corp.test` survived. `jane.o'brien@mail.test` retained `jane.o'`.                                                                                | Expand [email](../../src/core/detect/detectors/email.ts) candidates to Unicode letters, combining marks, apostrophes and internationalized domains. Test complete mailbox boundaries in prose, including decomposed accents.                                                                                              |
| German `nachname`, `geburtsdatum`, `plz`, Polish `telefon` and `Data urodzenia` leaked.                                                               | Let [country packs](../../src/core/packs/index.ts) contribute localized aliases to existing types. Accept Unicode keys including `imię`. Test with the model disabled and with individual packs selected.                                                                                                                 |

## Next priorities

**Addresses and speakers.** Of 125 incompletely covered addresses, 81 retained digits. The probes include US and German postcodes and a Polish house and apartment number. Add US street, unit and ZIP patterns to the US pack. Extend German coverage to separated street suffixes and multiword towns, and Polish coverage to digit-led streets and `m.` units. Expand around strong street or locality evidence only. Keep unrelated numbers on the next line intact.

Seven entire speaker names survived in message arrays. Use transcript context such as repeated speaker turns and quoted message starts to supplement [speaker filtering](../../src/core/detect/names.ts). Include `Agent: OK` and `Bad Request:` as controls. Of 95 incomplete organizations, 84 retained only `and` or `und` with optional punctuation and spaces. Prioritize actual names such as the entirely missed `Kłosowski Sp. p.` over increasing coverage of conjunctions. Test legal suffixes near exception delimiters.

**Developer formats.** Each row below has a reproduction in the probe file. Add context only when the local structure is unambiguous. For uncertain formats, offer a visible review hint.

| Format                     | What to add                                                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL INSERT and Rails binds | Align explicit column names to values only when counts agree. Recognize Rails `["dob", "…"]` tuples. Preserve placeholders such as `$1`.                                                                          |
| CSV and TSV                | Infer sensitive columns from headers, honor escaped delimiters and quotes, and check row widths. In the CSV probe both emails changed while both DOBs, SSNs and phones survived.                                  |
| XML and YAML               | Associate simple element text and indented scalar lists with their labels. Preserve tag names and indentation.                                                                                                    |
| Change logs and JSON Patch | Associate `field` with `old/new`, `key` with `value`, and the final segment of `path` with the patch value within one record.                                                                                     |
| Stack traces               | Scrub just the account segment after `/home/`, `/Users/` or `C:\Users\`. The Windows probe retained the surname and the Linux path retained the full username. Keep repository paths, filenames and line numbers. |

**Additional identifiers.** Start with explicit fields for bank accounts, passports, national IDs, medical records, insurance and student numbers. Offer selectable coverage for patient, employee and student IDs, device and advertising IDs, IMEIs, serial numbers and VINs. A device identifier may be useful for correlating events, so map repeats consistently. In a separate test, enabling UUID detection still left UUIDs under `advertising_id` and `device_id` untouched because the database rule won. Scope exceptions by domain and leave routine database joins readable. Add country-specific validation in the relevant pack, including Polish NIP where it identifies a person.

## Preserve debugging value and measure the fixes

I also observed the following with default inference. These are separate from the 61 fragment checks.

- `{"ssn":123456789}` inside a larger object produced a bare hyphenated value. `{"coordinates":[52.229676,21.012229]}` acquired an address in the numeric array. Both outputs were invalid JSON. A keyed ISO birthday generated a time of `45:61:41`. Respect scalar syntax, validate dates and guard delimiters. Use JSON parsing in tests for known-valid fixtures.
- `{"order_id":47422,"is_cancelled":1}` changed the flag to `3` because `cell` matches inside `cancelled`. Match key components. Test `cell_count`, `zip_compression` and `addressable` as negatives.
- `{"name":"Kim","Kim":"x","name_tag":"Kim","note":"Kim"}` renamed the key. Restrict repeat expansion in recognized field positions while retaining chat speakers and genuinely identifying map keys. Check that the same identity receives the same fake when semantic predictions disagree across occurrences.

For each fix, promote a failing probe and a neighboring preserve case to automated tests. Run rules-only tests, the model spike and the benchmark. Score every occurrence and inspect final output, including unchanged replacements, fragments, valid syntax and consistency. The [benchmark scorer](../../scripts/benchmark/score.ts) measures source coverage, and the [spike evaluator](../../scripts/spike/evaluate.ts) locates the first occurrence of each expected string. Neither metric alone certifies the copied text. Add delayed-worker, failed-worker, offline, keyboard and file-switch export tests in the browser and desktop shell. Keep a separate set of unseen examples for release evaluation.
