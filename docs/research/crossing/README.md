# Where crossing replacements come from

Keep the shipping engine unchanged. Moving a match to the aligned
name covered many partial misses and released previously masked text.
Restoring only separators **after** generating the fake improved
formatting without a measured coverage or mapping regression. It
did not cover any additional name. That approach needs independent
validation and a decision about which source range owns the fake.

The [protocol](../crossing-protocol.md) separates the first five
comparisons from two follow-ups. All 21 suites are synthetic development
or regression evidence. The [methods and commands](methods.md) describe
the backends, salts, score fields and checks.

## One skipped word can hide the wrong side of a name

In a colored development log, GLiNER replaced `by Erik` in
`Last ticket was filed by Erik Møller (urgent).` The same scores gave
`Erik Møller` when decoded with offsets only for words that emitted
tokens. The intervals overlap on `Erik`. Each also covers something
outside the other. We call this a crossing.

The [processor](../../../src/core/detect/semantic/gliner/processor.ts)
numbers only words with tokens in its word mask. The shipping
[decoder](../../../src/core/detect/semantic/gliner/decoder.ts) looks
up those positions in the full list of words. An ESC character takes
one position in the splitter and none in the word mask. When a name
contains no skipped word, each such omission before the name moves
both endpoints one word earlier. Once the shift reaches the name's
width, the original interval can miss the name completely.

We moved four redundant terminal resets from after to before each of
128 person records and 128 matched technical controls. The visible
text stayed identical. In the space-separated series, each row below
contains 128 positive inputs. The last three columns partition **exact
aligned person predictions** according to where the shipping decoder
placed that same score. These are predictions before resolution.

| Resets before record | Exact aligned | Same range | Crossing | Disjoint |
| -------------------- | ------------: | ---------: | -------: | -------: |
| 0                    |           123 |        123 |        0 |        0 |
| 1                    |           124 |          0 |      124 |        0 |
| 2                    |           124 |          0 |       54 |       70 |
| 3                    |           124 |          0 |       22 |      102 |
| 4                    |           125 |          0 |        0 |      125 |

The [trace](trace.csv) includes a second series with the space moved
before the resets. The splitter can join the final `m` to the following
word. Four preceding resets still gave 124 disjoint predictions out of
124 exact aligned predictions. The model inputs can differ across rows.
The paired decodes within each input use identical logits. A falling
crossing count can therefore accompany more severe displacement.

## What reached the final output

We revisited the two [name panels](../extension/README.md). Restrict
the analysis to partially covered person mentions for which the
aligned decoder supplied the exact full name. The original prediction
already crossed the name in all 958 final client crossings and all
810 operations crossings. We could verify the original word indices,
detector and score against the exact final range in 851 and 732 cases
respectively. The index check excludes long or condensed inputs.
Twelve client ranges grew during grapheme completion.

| Panel        | Final crossings | Same hit before resolution | Same range with local predictions only | Same range after removing local predictions |
| ------------ | --------------: | -------------------------: | -------------------------------------: | ------------------------------------------: |
| Operations   |             810 |                        810 |                                    810 |                                          82 |
| Clients      |             958 |                        946 |                                    958 |                                          78 |
| Reset series |             253 |                        205 |                                    253 |                                           0 |

For each crossing we removed every prediction overlapping the final
range. In the 160 returns the same bounds and type first reappeared
when the resolver filled repeats. Rules alone reproduced none.
The [stage replay](stages.csv) also found eight reset cases where
merging adjacent predictions created the crossing. In 40 others the
crossing already existed and terminal processing changed its endpoints.
These interventions test the resolver with fixed predictions. Editing
source text can also change the predictions themselves.

## Which interventions helped?

The [score table](score.csv) covers 44,096 input rows per salt. This
includes the two new stress suites and related renderings of old
incidents. Use these totals to audit the screen. They do not estimate
production error rates. Only 10 suites exercised the last policy.

| Policy                                 | Changed outputs | Partial mentions repaired | Marked units lost | Controls with more damage | Visible units restored | Fixed mappings changed |
| -------------------------------------- | --------------: | ------------------------: | ----------------: | ------------------------: | ---------------------: | ---------------------: |
| Move to aligned span                   |           4,172 |                     3,327 |                56 |                     1,569 |                 17,058 |                      0 |
| Cover union                            |           4,172 |                     3,330 |                 0 |                     1,569 |                      0 |                      0 |
| Move recognized names after separators |             943 |                       869 |                 0 |                       291 |                  2,392 |                     69 |
| Trim separator using alignment         |           1,352 |                         0 |                 0 |                         0 |                  3,455 |                     88 |
| Trim pipes directly                    |             834 |                         0 |                 0 |                         0 |                  2,128 |                    143 |
| Trim isolated words                    |           1,134 |                         0 |                 0 |                         0 |                  3,002 |                      0 |
| Restore separators after generation    |           1,511 |                         0 |                 0 |                         0 |                  3,972 |                      0 |

Both salts gave the same totals. The main risks differed by panel.

- **Moving the boundary can release a real name component.** In a
  December 20 incident, shifting `bint Jaleel` to `Jaleel Al-Nouri`
  revealed `bint` inside the marked `Sanaa bint Jaleel Al-Nouri`.
  All 56 lost source units occurred in documents already scored unsafe.
  No policy introduced a new unsafe document. That metric alone would
  have missed the losses.
- **Preserving the old prefix does not validate the tail.** The union
  repaired 941 partial mentions on the client panel while damaging 650
  controls. The operations figures were 802 and 588. There were no new
  control alarms. In the reset series, 200 of 423 proposed tails
  touched marked text and 223 were on controls. The older December 20
  panel gave 232 of 254 and 19 on controls. A review queue based only
  on this signal would have a workload sensitive to the role mix.
- **Changing the text used to derive a fake can affect a different
  occurrence.** Trimming `: Yağmur` to `Yağmur` changed the fake for
  `+ Yağmur` elsewhere in a roster. Punctuation can disappear from the
  person tokens while remaining part of the normalized owner string.
  The [generator](../../../src/core/engine.ts) retries collisions in
  document order. The pipe-only policy had zero fixed mapping changes
  across the initial 20 suites, then 143 on the targeted repeat suite.
- **A document-wide check moved the problem to edits.** Trimming a
  single word only when it had no differently spelled competing owner
  avoided fixed mapping changes. Changing the second line from a
  status message to a repeated name after a colon then changed the
  first line in 61 previously stable pairs out of 64. See the
  [paired edits](edits.csv) for new and resolved differences.

## Candidate for a separate validation

The last experiment kept the original fake, then copied a leading
separator and horizontal whitespace back into the output and adjusted
the highlighted ranges. It restored 1,986 separators with their spaces.
No moved or fixed fake changed. The edits produced no new first-line
changes. This candidate needs no second decode. It still leaves
surnames visible in cases such as `| Erik` followed by ` Møller`.

A highlighted source range now omits punctuation that participated
in generation. Directly generating from the shorter range can give a
different pseudonym. Review [ADR-0002](../../adr/0002-consistency-derivation.md)
before adopting this behavior. Test copies, manual keep and redact,
escaped fields, custom detectors, literal collisions and labels where
the punctuation belongs to the identity. The experimental renderer
asserts its assumptions and is unsuitable for production as written.

The [Electron comparison](worker.json) exercised all 725 changed
operations and client inputs plus five edit partners. Each worker
received 305 additional undo requests. Both matched their own replay
on every request. The experimental worker copies the separator inside
the output loop. The replay reconstructs the output separately after
generation. This checks implementation agreement under the default
configuration. It does not cover manual corrections or a packaged app.
