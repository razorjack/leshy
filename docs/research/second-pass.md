# Where to combine two model passes

## Protocol before inference

The [NFC experiment](observations.md#adding-predictions-can-reduce-the-coverage-of-the-final-replacements)
found individual marked offsets lost when adding predictions. Check
whether combining masks after resolution retains comparable gains.
This experiment measures source coverage. It cannot establish that an
export is consistent, usable or safe.

Use the frozen engine at `ee883a3` and both shipping WebAssembly
configurations in Node. Compare two [interventions](../../scripts/studies/second-pass.ts)
separately. Give inference the original input and then a transformed
copy. Run rules and resolution on the original text throughout.

- Use the 4,389 development documents from the NFC experiment. Project
  the normalized predictions back to complete original graphemes.
- On the 9,216 [transfer cases](transfer.md), uppercase every lowercase
  word initial, skipping mappings that change UTF-16 length. Letters,
  combining marks, digits and underscores continue a word. This changes
  keys and messages as well as identities. Report all three spelling
  variants separately. Applying the transform to the entire input
  prevents annotations from identifying the target at inference time.

Both suites were used during development and share some inputs. Compare
the following alternatives to the original resolved mask for each row.

1. Use the transformed predictions alone.
2. Resolve a [union](../../scripts/studies/projection.ts) of decoded
   predictions. Repeat allowing only additions containing an original
   prediction from the same detector.
3. Resolve both passes separately. Take the union of their masks as an
   upper bound on coverage. Repeat with only second-pass replacements
   enclosing a first-pass replacement from the same detector.
4. Require the second-pass replacement to enclose every first-pass
   replacement it touches, all from the same detector. Require at least
   one overlap. Repeat with expansion confined to one word, consisting
   only of letters or combining marks.

Report losses and gains at their original offsets, new and resolved
documents with any uncovered letter or digit, completely untouched
occurrences, new clean alarms, changes on explicitly marked controls
and additional unmarked text. Count documents with each change. Keep
gains and regressions separate. Check the original and transformed
prediction digests, the actual number of altered inputs and the number
of masks that change. Any loss under a late union is a scoring defect.

The primary comparison is containment before versus after resolution.
Measure how often the early method adds a clean alarm or loses coverage
and how many documents each recovers. Inspect the stricter alternatives
for residual damage. A late union combines decisions at source offsets.
It supplies no generator or overlap policy for the resulting spans.
Keep this research separate from the shipping worker.

## Results

Combining the two resolved masks retained more of the original
coverage than combining decoded predictions. It also changed which
errors the system could fix. In these tests the late containment
policy never recovered a completely untouched occurrence. It did
complete hundreds of partial masks. We kept single-pass inference.

The [source-mask results](second-pass.csv) cover 4,389 inputs that
change under NFC and 9,216 that change when we uppercase initials.
Each intervention changed every input in its panel. The initials
baseline reproduced both shipping prediction digests from the
[transfer replay](service-pairs.csv). The panels overlap, so we
report them separately.

Each recovery is a document in which no marked letter or digit
remained uncovered after previously exposing at least one. Whole
repairs count previously untouched occurrences that gained any
coverage. A whole repair can still leave identifying text visible.
Losses and extra masking are UTF-16 source units, measured without
subtracting gains elsewhere.

| Model and input  | Containment | Recoveries | Whole repairs | Losses | New clean alarms | New controls touched | Extra masking |
| ---------------- | ----------- | ---------: | ------------: | -----: | ---------------: | -------------------: | ------------: |
| Desktop NFC      | Early       |        289 |            34 |      0 |                3 |                    4 |           198 |
| Desktop NFC      | Late        |        268 |             0 |      0 |                0 |                    0 |            94 |
| Desktop initials | Early       |        201 |            31 |      0 |               17 |                   41 |         2,715 |
| Desktop initials | Late        |        172 |             0 |      0 |                0 |                    0 |         1,610 |
| Demo initials    | Early       |         82 |            21 |      6 |               14 |                   54 |         2,598 |
| Demo initials    | Late        |         60 |             0 |      0 |                0 |                    4 |         1,499 |

On the demo, NFC changed zero final masks under every policy. A
late union retains every original source unit by construction.
Requiring an existing replacement for containment also makes an
entirely new clean-document alarm impossible. A new mask can still
reach an untouched control in an already changed document.

### What a zero alarm count misses

After inspecting the extra masking we counted expansions of existing
alarms and controls. The second replay reproduced every original count
and digest. The following counts are post hoc.

- Late desktop NFC containment replaced 94 additional unmarked units
  in 24 documents. Of those units, 66 were in 19 clean documents
  with existing false alarms. For example, a partial mask on
  `Tâche terminée` expanded to cover the rest of the first word.
  Twenty already touched controls gained coverage. Clean documents
  and controls can overlap.
- With capitalized initials, late containment expanded 55 existing
  desktop alarms and ten demo alarms. It touched additional offsets
  in 40 and four already affected controls respectively.
- Requiring containment of every overlapping replacement still added
  91 unmarked units in the desktop NFC panel. Restricting that expansion
  to one word recovered just two documents and added 41 units.

On the initials panel, 137 of the 172 desktop late-containment
recoveries came from the lowercase variant. There were 18 on original
spellings and 17 on decomposed forms with double spaces. The demo
counts were 38, 11 and 11. The transform also changes surrounding
text, so a change on the original spelling is possible.

### Why combining predictions is still risky

An unrestricted early union lost eight marked units on desktop NFC,
23 on desktop initials and six on demo initials. None of those losses
made a previously safe document unsafe. The demo lost the same six
units under early containment. Counts of newly unsafe documents alone
would have accepted those regressions. Unrestricted late union avoided
losses but added 37, 329 and 375 clean alarms respectively.

These are synthetic development measurements on one machine. We did
not generate output from the combined masks or measure the cost of
a second pass. The overlap policy, consistency of replacements,
explicit keeps and style preservation would all need verification
before a product change.

## Reproduction

Stage the frozen engine and the later [study](../../scripts/studies/second-study.ts)
and [scorer](../../scripts/studies/second-score.ts) under the checkout.
Use local assets and run from the project root. Compare the digests on
the `all` / `transformedOnly` rows. The output digest covers the four
actual scrub results in order, before computing the late masks.

```sh
root=$(mktemp -d .benchmark/second.XXXXXX)
git archive ee883a3 src/core scripts leshy.config.ts tests/fixtures | tar -xf - -C "$root"
git archive e3b47e2 scripts/studies/second-pass.ts scripts/studies/second-study.ts scripts/studies/projection.ts | tar -xf - -C "$root"
git archive 2850eab scripts/studies/second-score.ts | tar -xf - -C "$root"
for model in wasm demo-wasm; do
  for mode in nfc initials; do
    LESHY_LOAD=unknown LESHY_RUN="second-$model-$mode" node --import ./scripts/record-timing.ts "$root/scripts/studies/second-study.ts" "$model" "$mode"
  done
done
```
