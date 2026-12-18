# Redaction in the shipping pipelines

We changed the shared engine while keeping the default desktop model
(GLiNER X-Small), website demo (Newmean Small), weights and thresholds
fixed. All examples are synthetic. The [results](shipping.csv) compare
the starting engine at `86b61df` with checkpoints in local development.
These are accuracy measurements in Node with native CPU inference.
They do not measure interactive speed, renderer behavior or the prevalence
of these problems in user documents.

## What the counts mean

- `whole` counts marked occurrences with all their identifying characters
  visible. A partly masked name can still identify someone. Check
  `unsafeDocuments` for documents with any such characters remaining.
- `falseAlarms` counts changed documents among the `cleanDocuments` controls.
  `excess` counts UTF-16 code units replaced outside all marked spans across
  both clean and sensitive documents. A lower alarm count can coexist with
  more damage in sensitive documents.
- `inexact` requires the right type and both boundaries. An inexact replacement
  can still cover all identifying characters. See the [scorer](../../scripts/climb/score.ts)
  for punctuation, repeated values and organization connectors.
- `violations` includes invalid JSON, broken offsets, instability on a second
  scrub and surviving regression fragments. The scorer skips coverage
  accounting on failed integrity checks. The baseline desktop development
  score excludes one such document.

## How we used the samples

The [main corpus](../../scripts/race/corpus.ts) has 6,496 development and
2,505 validation documents. We inspected development errors, replayed
the same predictions after engine changes and used aggregate validation
results repeatedly to reject regressions. We also compared individual
whole misses and integrity failures by hashed identifier, so a net gain
could not hide a new whole exposure. Validation results reflect selection.
The protected final evaluation is separate.

The [context probes](../../scripts/studies/contexts.ts) pair personal names
with operational labels across 12 layouts. They vary case and Unicode
normalization, preserving distinct spellings only. Of 2,628 documents,
960 have no marked value. A technical label next to an email address is
still a sensitive document. Replacing the label there increases excess
without triggering a clean alarm.

These probes caught a regression that the main controls missed. At
`4fc4a77` desktop whole misses on the probes had fallen from 300 to 85,
but clean alarms had risen from 525 to 685. We then used the probes for
development. Matching complete operational labels, respecting field
boundaries and using adjacent replies reduced the counts to 58 and 169
at `4ec805f`. These layouts reuse the same names, so they are not
independent trials.

At the same checkpoint the desktop pipeline left 101 of 4,077 validation
occurrences fully visible, down from 213. Documents with identifying
characters remaining fell from 273 to 160. The demo went from 811 to 663
whole misses, but replaced 47 additional UTF-16 code units outside the
marked spans. Clean alarms stayed at 223 of 612 on desktop and 257 of 612
in the demo. Improvements on development controls did not carry over to
validation controls.

## Changes and rejected alternatives

- Preserve JSON escapes at both ends of a semantic span. Keep directory
  escapes under the directory parser's control.
- Use record type, paired keys, role fields and neighboring chat turns to
  recognize names. Restrict display hints to personal records. Treating
  every display string as a name also changes widget labels.
- Preserve the method and exception class in a stack trace. Suppressing
  the entire call hid personal arguments. See the
  [indentation experiment](observations.md).
- Preserve complete operational phrases in ambiguous role fields. Matching
  only the first word as a login still changed clean controls. Do not apply
  that exception to explicit personal names or companies.
- Keep nonempty model spans when copying across repeated numeric fields.
  Combining predictions from multiple representative lines remains an
  experiment because of its false alarms.

## Reproduction

Use the repository's pinned Node version, installed dependencies, desktop
model and verified demo assets. Run from the repository root with the
[timing protocol](timing.md). The runner reports only aggregate counts
and SHA-256 digests of the cases, predictions and per-document scrub
digests in order. It aborts on missing inference. The commands below
use the same scoring code for both engines. The staged source directories
are disposable and contain no user data.

```sh
for rev in 86b61df 4ec805f; do
  dir=".benchmark/shipping-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive HEAD scripts tests/fixtures | tar -xf - -C "$dir"
  for model in desktop demo rules; do
    for suite in main contexts; do
      LESHY_RUN="shipping-$rev-$model-$suite" LESHY_LOAD=unknown \
        node --import ./scripts/record-timing.ts "$dir/scripts/studies/shipping-score.ts" "$model" "$suite"
    done
  done
done
```
