# Does removing a style byte restore the identity link?

The [earlier controlled replay](desktop-transfer.md#holding-the-second-prediction-fixed)
found the last character of a terminal command attached to the
identity used to generate linked pseudonyms. Keep all source spans,
variant matching, model settings, raw predictions, generators and
retry behavior fixed. Change the linked identity only when the
semantic person seed starts on the final `m` of a complete SGR
command. Require the exact command at that source position. Keep a
literal leading `m`, including one immediately after that command.

Use the earlier two salts and the 16 development and 16 transfer
names from the accent fixtures. Include a middle word and compare
exact, plain and one-character-early predictions. Check the original
two- and three-word agreement counts as well as outer and middle
components. Include new names and style sequences beyond that design.
No previously consistent pair may regress. Expect some disagreements
from independent middle-name draws and retries. Do not repair those
by changing the generator in this experiment.

Replay the raw Electron traces for both opened panels, the frozen
Nym person and organization readings on changed inputs, and the
colored GLiNER panel. Require each baseline record to match before
comparing the results. At both salts check coverage, source offsets,
syntax, unrelated mappings and consistency of repeated mentions.
Report how often the change actually triggers. Stop if a previously
consistent pair breaks, a range moves, an unrelated mapping changes
or we find evidence of new linked disclosure. Document affected
mappings under ADR-0002 before adopting a change.

## Revision before worker replay

A development control put `Switched to a new Branch` before a colored
`Nina Branch`. The current engine links the standalone word to the
raw owner, which starts with the command's final letter. Changing
that owner everywhere could make the replacement of the predictable
word reveal the surname. Reject an unconditional correction. Test
only a complete forward repeat whose raw text exactly equals the
visible name and whose first letter also immediately follows a real
SGR command. Keep standalone words, logins, reordered names, inferred
word forms and partial matches unchanged. Measure the broad version
on the control for comparison.

## New worker cases

Freeze a [second set](../../scripts/studies/context-owner-panel.ts)
of 24 names, each repeated in six frames, with two or three words,
plain or in three styles, by itself or after 16 trace lines. These are
2,304 same-author synthetic documents. Compare the earlier and revised
workers on identical cases, and audit the earlier adapter traces with
both engines and both salts. The full-name equality check compares
visible text after replacement. An unchanged exposed name could agree
with itself, so report coverage separately and count fully covered
pairs explicitly. Do not select another rule from this panel.

After inspecting the first Nym results, also count gains and losses
in agreement on the first and last whitespace-delimited output
words in fully covered pairs. This exploratory measure credits a
partial improvement in agreement even if a middle name differs.
Keep complete-pair agreement as the primary result.
