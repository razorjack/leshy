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
