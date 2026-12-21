# Which GLiNER corrections can we keep?

Development is complete for the first screen. Freeze these choices before
examining the new challenge, transfer, painted or broad regression results.
Some predictions are already cached. Both December panels are open,
including their original error analyses. This is a regression test.
No new blind sample or speed claim is involved.

## Decision

Compare each result to the original GLiNER X-Small pipeline, not just
the failed coordinate patch. Require no lost marked UTF-16 positions,
no new whole misses, unsafe documents, clean alarms, broken integrity
checks or style changes. Check visible damage on positives, changes to
existing mappings and literal collisions separately. Count reductions
against the original and the aligned alternative. Report incident and
role ambiguity, including cases where the same literal is sensitive in
one context and technical in another. A failed arm stays experimental.

## Frozen alternatives

The [capture](../../scripts/studies/boundary-capture.ts) compares the
original and aligned lookups on one score grid. A second inference
shortens the grid to the number of token-emitting words and rebuilds
span indices. The visible alternative runs detection and resolution
on text without SGR commands, then projects accepted spans to source
coordinates. Use the archived WebAssembly captures for both December
panels, which have no compact-grid pass. All other suites use native
ONNX. Keep model assets, thresholds and generator settings fixed.

A [second prompt](../../scripts/studies/boundary-contrast.ts) on the
visible input appends four labels to the standard list. Treat a technical
classification as competing evidence. Scores across prompts are heuristic.
The [policies](../../scripts/studies/boundary-policy.ts) operate after
resolution to isolate a lost match from changes in repeat detection.

- **Precision** drops a weak unlinked semantic span below 0.8 if a
  technical vote encloses it at 0.5 or above with margin at least 0.05
  and no overlapping identity vote. This was the lowest setting with
  zero lost positions on all four development suites.
- **Joint** adds visible semantic spans scoring at least 0.9 and supported
  by a nontechnical vote at identical endpoints before applying precision.
  The original spans keep coverage through containment or gap filling.
  This setting cleared many misses on short shifts but still introduced
  a control alarm on development incidents.
- **Add** restricts additions to multiword person predictions on styled
  inputs with a second score of at least 0.8. An addition must be disjoint
  or extend one unlinked semantic person range. Never cut a name around
  another replacement.
- **Strict** tests the competing label only at identical endpoints on
  two- to four-word names with original score below 0.7, technical score
  at least 0.6 and margin 0.1. Exempt known people, legal forms, linked
  mentions and exact repeats in the accepted spans.
- **Paired** applies strict after add. This is the conservative candidate.
  Also report each component separately.

The development suites were short shifts, standalone pilot prose,
desktop incidents and the race development set. The [challenge](../../scripts/studies/boundary-challenge.ts)
crosses 24 spellings with eight pairs of roles and four renderings.
It was written during the session after the development pilot. Treat it
as a deliberate stress test. Avoid tuning on its outcomes. The broader
screen includes standalone transfer prose, short painted values, history,
terminal, variable logs and the two prior incident panels.

## Exploratory follow-up

After seeing the native screen and December 20 results, keep the same
rejection criteria. A stricter technical score still lost coverage, and
disjoint additions caused control alarms. Compare the following policies
on the same data. The [caption stress test](../../scripts/studies/boundary-challenge.ts)
adds 16 spellings in six paired contexts and three renderings. In half
of these examples, the UI actually displays a customer or supplier name.
Evaluate the policies as written before inspecting those predictions.

- **Context** requires a UI cue immediately before the technical vote,
  in addition to the precision thresholds. Keep known people, legal forms,
  repeats and values outside the two- to four-word pattern.
- **Completion** retains all original spans. On styled text add uncovered
  words from an aligned person or organization prediction overlapping a
  single unlinked semantic span of the same kind on a letter. **Agreement**
  also requires the same type and endpoints in the visible interpretation.
  **Combined** runs agreement after context. Watch for separate fakes
  within one name and for extra damage on controls with existing alarms.
- **Contained** restricts add to extensions of existing matches.
  **Union** accepts even disjoint semantic additions from the aligned
  pipeline and fills gaps at crossing spans. It provides a high-coverage
  comparison. It can change mappings and resegment values.

Check the fate of each new aligned whole miss, distinguishing full
protection from partial coverage. Also track newly whole desktop misses
including literal collisions, and exact, expanded and resegmented ranges.

## Second follow-up

After the caption screen, test whether requiring a second distinct
technical classification with its own UI cue on the same line and
no competing identity prediction on that line helps. The new pairs
use the same 16 names and vary the preceding sentence to explain where
the label came from. Each display now has two cues. A UI label can
still carry an identity. Treat reductions in alarms as provisional.

Also try completing an existing span from aligned proposals before the
engine filters them, with and without requiring an overlapping prediction
of the same type and exact score in the accepted original spans. Equal
scores alone cannot establish common origin. Count newly covered unmarked
text on positives and controls separately. Report unchanged control alarm
counts alongside damage within already affected controls.

The first raw replay stopped at the non-overlap assertion on December 21.
Adjacent model windows can supply overlapping candidates before resolution.
Discard both proposed additions wherever they intersect, retain the original
span, and repeat the second follow-up for every suite. The first follow-up
used already resolved spans.

## Third follow-up

After the raw replay, require strict containment by an aligned person
proposal with a known given name, the same score and no competing
overlap. Expand a single unlinked semantic span to keep one replacement.
For precision require that the existing interface-label grammar recognizes
the entire original match at the exact technical endpoints, in addition
to the contextual checks. Test each policy and both together. Add a
palette stress test before running them. It includes technical-looking
trading names and built-in commands named after people. These are
deliberate counterexamples to the proposed assumptions.

## Fourth follow-up

Three remaining partial mentions in the supported replay share a single
December 20 transcript. Test enlarging a detected person to a complete
individually styled name when the visible pipeline returns the same
name twice. Combine this with supported additions. This is a retrospective
repair designed with the failure visible.

On development controls some false address matches ended outside the
token-emitting grid. In uncondensed single-window inputs, count each ESC
as a skipped word. Test dropping an exact address prediction outside
that upper bound. Also test limiting this to one lowercase word and
a period, and combining that version with known and repeated extensions.
Exercise address endings and ordinary terminal messages in a new small
stress suite. Do not extrapolate to other tokenizers.

## Fifth follow-up

After seeing the address failures, require a technical prediction on
the ending, no overlapping identity vote and no overlapping ordinary
proposal on the unstyled text. Count even weak proposals before the
engine filters them, using each detector's adapter threshold. Compare
this veto on both versions of tail suppression and pair the lowercase
version with the known-name extension. Test previously unused place
names including homonyms in six new log frames. These are exploratory
tests of a heuristic using the same model with different inputs.

## Threshold check

After the consolidated replay, run every developmental technical
threshold on all 17 suites and add 0.8 and 0.9 with the same 0.1
margin used at 0.7. Count lost offsets and whole misses at each
setting. A threshold with no changed outputs provides no evidence of
a useful precision improvement. The addition and joint cutoff grids
remain development diagnostics.
