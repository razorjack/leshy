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

## Results and decision

Apply the narrow ownership correction and document its mapping change
in [ADR-0002](../adr/0002-consistency-derivation.md). In the
[controlled replay](context-owner-control.csv), all 384 inputs retained
coverage and styling. In 128 cases the semantic prediction included
the command terminator. All 128 previously used the wrong owner and
all 128 now use the visible name. Of the 64 two-word cases, 62 now
produce identical repeated names. Both remaining disagreements involved
a retry after an apostrophe in the full name. All 64 three-word cases
still differ, 63 only in the middle word. Exact and plain controls
kept their previous counts.

Changing the prediction to start exactly on `Nina` in the standalone
`Branch` control made the fakes share a surname at the first salt,
but not at the second. This illustrates the risk of a broad link.
The narrow change kept the original output at both salts with either
prediction. We did not change generation or retry behavior.

The [worker replay](context-owner-audit.csv) compares the original
source at `a097cba` with that source plus the change to
`terminalStyle.ts` and `variants.ts`. On the 2,304 new repeat documents,
both synthetic salts gave the following counts. Count a covered pair
only when the whole document has no uncovered mark and neither output
crosses an annotation boundary.

| Worker              | Covered pairs | Matching before | Matching after | Changed documents | Changed replacement ranges |
| ------------------- | ------------: | --------------: | -------------: | ----------------: | -------------------------: |
| GLiNER X-Small      |           601 |             530 |            530 |                 0 |                          0 |
| Nym Small trial 147 |         1,549 |           1,151 |          1,153 |                30 |                         34 |

Four of 24 base names accounted for the 30 affected documents. Two
whole pairs improved. Among covered pairs, first or last words agreed
in 23 additional comparisons. We checked the word measure after seeing
the small full-pair change. A repeated name can have some components
predicted independently, so changing the owner of a linked component
need not restore the whole name. Neither the covered count nor the
number of technical alarms improved. This is a mapping repair with a
small measured benefit on the experimental worker.

On the December 20 panel, only one document changed under each Nym
policy. The earlier raw worker's two copies now agree, but some text
remains exposed. Both supplementary workers still produce distinct
renderings. On December 21 the raw worker and the changed outputs of
both supplementary readings were unaffected. GLiNER did not change a
record on either panel or on the painted inputs. No checked mapping
changed outside an annotated person. No checked pair that previously
agreed started to disagree. These panels cannot exclude unrelated
changes on other inputs.

## Reproduction

Use a fresh ignored directory under `.benchmark` for `old` and extract
`git archive a097cba src/core | tar -xf - -C "$old"`. Run
`node scripts/studies/context-owner-control.ts "$old"`. To reproduce
the original standalone study, use the code before this mapping
change. The [control script](../../scripts/studies/context-owner-control.ts)
can compare the two implementations without switching the working tree.

Use the [desktop recipe](context-results.md#reproduction) with suite
`owner`. Collect `gliner-trace` and `nym-trace` with the original trace
build and run `gliner` and `nym-cache` with the revised desktop build.
Save revised passes as `$prefix-$model.json`. For each original trace
run the following, using the corresponding local paths.

```sh
LESHY_REVISED_PREFIX="$prefix" node scripts/studies/context-owner-audit.ts "$old" "$trace"
```

Repeat for `independent` and `sealed`. For December 20 Nym, append the
old line and context worker passes and provide corresponding revised
passes as well. The audit checks the original trace against the old
engine and every revised result against the new engine at the default
salt. It also compares both engines at a second salt, holding predictions
fixed. The additional `painted` GLiNER and December 21 supplementary
Nym checks omit the prefix. They use local replay only, limiting the
supplementary checks to records where the original supplementary and
original raw worker differed. Their denominators are 44 and 79.
The earlier sealed material remains local. The corpus author knew the
issue when constructing the new cases. All timings were under shared
load.

The Node spike passed. The release probes produced byte-identical
reports before and after the change. All 61 release and 212 coverage
cases retained no marked fragment. On 100 clean documents, one changed
with rules only and two with GLiNER.
