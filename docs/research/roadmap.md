# Research roadmap

Use this list to choose the next experiment. The [notebook](observations.md)
records what we measured, including negative results. At the end of each
session, link the evidence here, leave a concrete follow-up for unfinished
questions and move completed work to the history. Publishing an article
requires a separate decision.

## Current priority · Desktop model selection

1. Decide whether Nym Small should replace GLiNER X-Small in Leshy
   Desktop. Keep GLiNER in production during evaluation. Compare the
   current pipelines under the [decision protocol](desktop-choice.md).
2. The [working draft of Does the Best Model Stay the Best After
   Engineering the Pipeline?](https://leshy.razorjack.net/research/model-ranking/)
   covers the paired traces, [fixed-score comparison](coordinates/README.md),
   replication and [alarm budgets](budgets/README.md). Update the
   [manuscript](drafts/model-ranking.md) and revision history when new
   evidence changes the conclusions.

Prefer new incident formats and structural repairs over expanding word
lists. The other questions below support these priorities when they
explain a difference between the two desktop candidates.

### Next desktop session

Keep GLiNER X-Small as the desktop default. The [boundary study](boundaries/README.md)
recovered all 14 known coordinate regressions in replay, but added
collateral replacements. Neither panel is blind.

1. **Define the scope of Keep.** The [desktop checks](transfer/corrections.md)
   found both ignored corrections and newly exposed references.
   The [fixed-revision comparison](revision/corrections.md) separated
   keeping one occurrence from keeping every exact match. Removing
   a final match before generation can change another person's fake.
   Test an explicit occurrence action with a fixed revision and
   collision checks against all original values. Invalidate it on edit.
   Show which selected and unrelated ranges would change before export.
   Verify both controls after edits and undo, including repeated text
   under different punctuation and longer matches containing the value.
   Keep highlight ranges separate from replacement ranges. The
   [independent validation](separator-validation/README.md) rejected
   automatic separator restoration.
2. **Reduce false positives without silent releases.** Treat disagreements
   about captions and terminal locations as possible review cues.
   Compare review load and silent exposures at a fixed budget against
   a random review queue. Count newly damaged control positions even on
   inputs with existing alarms. Keep automatic suppression experimental.
3. **Test standalone surnames independently.** The [ownership study](help-observer/README.md)
   found little difference on repeats but 305 distinct-person references
   fully covered by GLiNER and wholly missed by Nym. Separate missing
   adapter proposals from downstream speaker rejection. Include new
   languages, multiple owners, no declaration and clean technical matches.
4. **Compare coverage at matched alarm rates.** The [coarse sweep](budgets/README.md)
   matched 16 alarms only after we inspected the pooled results. Search
   distinct score thresholds near the target on calibration data, both
   across labels and per label. Freeze the target, acceptable deviation
   from it and maximum difference between systems before opening new
   authors' incidents and controls. Include addresses and new terminal
   formats. Report actual rates, paired whole and partial misses and
   damaged control positions. If the rates fall outside tolerance,
   report the mismatch and leave the comparison open.
5. **Correct GLiNER's word lookup without exposing previously covered text.**
   Replay identical scores against the v0.9.1 lookup. Trace the
   [14 new whole misses](coordinates/README.md#what-still-fails) and
   [extra edits in 119 controls](boundaries/README.md#boundary-repairs)
   through decoding, filtering and replacement. Test whether a repair
   preserves the gains on styled names without losing marked positions
   or swallowing adjacent technical text. Check replacement consistency
   and Keep behavior. Include the [program outputs](transfer/terminal.md)
   and verify erase commands, parsed keys and replacement types.
   Freeze the candidate before independent validation
   on fresh layouts and verify the exported text in Electron.

### Further desktop work

1. The [matched context study](context-results.md) located the Nym
   misses in the token predictions. The [cue pairs](context-cues.md)
   and [adjacent lines](context-nearby.md) showed why neither automatic
   supplement is ready. Test the value of context before expanding a
   local reading. Separate preceding and following cues from filler
   using a fixed central target and equal token lengths. Test new
   authors and applications. Measure how often review flags point to
   the actual missed words, especially on technical homonyms.
2. The [terminal experiments](context-style.md) rejected both the
   punctuation change and a narrower known-name repair. Keep technical
   labels beginning with given names in future evaluations. Check how
   often each rule actually fires before relying on a regression suite.
3. The [complete styled repeat correction](context-owner.md) fixed
   ownership in the controlled examples. Whole names and separately
   generated parts can still disagree because of retries and
   middle-name generation. Test those mechanisms separately, including
   the cost of changed mappings and newly linked technical words.
4. Before reconsidering the model, obtain fresh incidents with
   independent authorship, new layouts, multilingual names and matched
   technical values. Repeat the controlled edit comparison on a second
   quiet machine. Vary how many lines change and where the eligible
   lines occur. Include the startup and memory costs.
5. For the article, show both the paired ranking reversal and the
   failures to reverse. Report sensitivity to the scenario mix and
   separate the effect of replacing a model from changing its inputs.
   The [trace](desktop-transfer.md#the-engine-reversed-the-order-on-the-same-proposed-spans)
   isolates stages on the same recorded predictions. The
   [replication](sealed-results.md) separates the direction of change
   from the final winner. Next vary the amount of surrounding text
   independently of placement on development inputs. Keep the same
   number of tokens and compare early and late insertions with neutral
   and incident-related context.

## Queued experiments

### Paper 4 · When a Unique Pseudonym Points to the Wrong Operator

The [December 25 evidence guide](linkage/guide.md) maps the claims
and controls. The [ticket experiment](linkage/README.md) measured
which repeated references could be linked, when that helped identify
an earlier action and what happens if a follow-up becomes public.
The [paste comparison](linkage/paired.md) and [appearance controls](linkage/appearance.md)
show limits of moving a boundary or changing a salt. These interventions
do not establish a preferred default.

The [open roster](linkage/roster.md) includes absent operators, a
reader without private templates and hypothetical membership priors.
The [ordering](linkage/order.md) and [joint directory](linkage/joint.md)
tests traced wrong attributions to local uniqueness. The result
[transferred to new names](linkage/transfer.md). [Screened Keep pairs](linkage/collisions.md)
and [edit history](linkage/reservation.md) extend the earlier
[constructed collision](revision/corrections.md#what-the-two-panels-missed).
The [reader comparison](linkage/demo/readers.md) shows why the
recipient's method belongs in any reported result. A [third reply
author](linkage/demo/outsiders.md) exposed false choices that were
impossible to observe with a guaranteed match. The [demo replay](linkage/demo/README.md)
repeated the ticket and directory tasks with another shipping pipeline.
[Changing the public salt](linkage/demo/rotation.md) preserved nearly
the same number of wrong short-form answers but almost never the same
wrong choice on the same query.

The [first draft](drafts/unique-pseudonym.md) is ready for manuscript
review and remains unpublished. The December 25 evidence review and
[additional generator controls](linkage/transfer.md#a-third-operator-changes-without-sharing-the-original-collision)
support the mechanism. Leave the product default unchanged.

1. Review the distinction between what the recipient sees and what
   the scorer knows, the denominators for selected cases and the scope
   of the [prior work](literature/README.md). The remaining experiments
   concern generalization and policy.
2. Test an independently specified debugging task with an unknown
   number of actors and a reader who does not know the field positions.
   Keep the third-author control. Vary field order independently
   of the actors so that a reader cannot succeed by matching labels.
   Include shared names, mixed spellings and unrelated public context.
   Freeze the reader and prompts before opening the cases.
3. Before proposing a product change, have the sender choose which
   records belong together under uncertainty. Measure debugging cost,
   wrong choices and which links survive an accidental merge or split
   and a newly public reply. For Keep, test standalone words inside
   longer protected values, labels and encoded records. Compare actual
   displayed text after deletion and undo with a fresh paste.
4. Keep the [dictionary observer](help-observer/README.md) separate.
   Test whether an edit to public wording adds useful information
   beyond a labeled earlier release. Include same-spelling decoys and
   different owners. Record false associations as well as recoveries.

Use the [assessment of diminishing returns](observations.md#are-returns-diminishing-on-familiar-examples)
to guide the next longer session. Try spending 40% of the time finding
failures in independently authored incidents and real program output
with synthetic values, 35% fixing shared causes and 25% testing research
questions. Track rejected ideas too. Keep the final holdout separate.

### Localizing review evidence

Test whether scoring each field or line independently keeps unrelated
replacements from displacing useful review suggestions. Hold the
original masks fixed first, then repeat with actual model runs. Charge
for the number of excerpts and the amount of text a reviewer must read.
Compare extra inference with reviewing more documents.

### Names across languages and writing systems

Extend the [timestamp study](timestamped-logs.md) with names written
independently of Faker. Pair composed and decomposed accents, combining
marks, mixed scripts, non-Latin names and transliterations across locales.
Include different people whose names collapse under aggressive folding.
Check grapheme boundaries, original UTF-16 offsets, surviving fragments,
consistent replacements and accidental merges. Keep names outside the
generator's vocabulary as a separate group.

### Equivalent representations of the same incident

Render each synthetic incident as plain text, colored terminal output,
nested escaped JSON, a Markdown code block, a diff and a truncated trace.
Vary escaping depth and truncation independently. Compare visible coverage
after mapping each result to the original text. Check that the output
still parses where applicable, keeps technical syntax and leaves bytes
outside replacements unchanged. Distinguish lost context from formatting
alone by comparing the same visible excerpt in every representation.

### Independent evaluation before making broader claims

Freeze the engine, model versions, comparison systems, scoring rules and
failure criteria **before** collecting a new assessment set. Have a separate
author write long, messy fictional debugging sessions without access to the
engine's rules, generators or previous failures. Agree on annotations and
resolve disagreements before running inference. Keep every input synthetic.

Run once on the shipping workers. Report failures by incident and source
format, including whole identities left visible, partial exposures, clean
false alarms and damage to useful text in mixed documents. Record any
follow-up tuning separately and retire this set to regression use. Keep the
campaign's independent final holdout out of the optimization loop.

## Optional research worker and benchmark refresh

Use the [optional CUDA presets](cuda.md) for exploratory Nym or paired
inference on a requested NVIDIA worker. Confirm selected settings on
CPU. [Batch peer sensitivity](observations.md#another-document-in-the-batch-can-change-a-redaction)
replicated on two CPU architectures. Check whether per-example
quantization removes it before using batched GLiNER predictions.
Keep development throughput measurements separate from desktop latency.

Use the [worker protocol](worker.md) only on explicit request. The
[worker pilot](worker-pilot/README.md) found different model ranges and
outputs on the two machines. Keep caches local. The next publication
target is the Ryzen 9 5950X. The [runtime study](edition2/README.md)
localized the difference to native inference. Equivalent unsigned
weights closed most of the GLiNER Multi PII gap. Keep this experiment
separate from the [completed Ryzen rerun](edition2/bridge.md).
The [independent panel](../evaluation/v2/README.md) found that
the resolver reversed GLiNER X-Small and Nym Small on whole misses.
Both original Nym adapters failed ANSI alignment. The
[application replay](../evaluation/v2/application.md) found that
experimental Nym Small handled both colored views, tied GLiNER on
plain whole misses and changed far fewer controls. Both shipped
interfaces passed Keep and fallback checks. The [quiet Ryzen runs](../evaluation/v2/timing.md)
found that the faster desktop worker depended on the edit. The
[cache controls](observations.md#equal-width-edits-can-reverse-window-reuse)
separated word-count changes from token-count changes. The [Edition 2 website draft](benchmark-refresh.md)
is ready for editorial review. Publication remains a separate decision.
Omit renderer peaks pending a [validated memory probe](edition2/quiet.md#renderer-memory).
For the next quality
study, isolate the [repeated-name type change](edition2/application.md#checking-the-repeated-name-in-a21)
and Nym's partial losses in uncolored logs. Keep the original independent
results frozen. If tuning on these cases,
collect a new panel before making further independent claims. Compare actual
intermediate integer products if investigating the remaining gap.

For future throughput work, compare a long batch on each host with a
split batch, including setup and transfer time. Keep both hosts' scores
separate. Extend the [interactive edits](desktop-transfer.md#repeated-edits-in-electron)
with varied suffixes, edit positions and timed cache resets before
generalizing to everyday use.

## Questions for a possible paper

The proposed focus is how to evaluate the privacy of a hybrid redaction
pipeline from input through exported text. Consult the [citation guide](literature/README.md)
and [evidence register](literature/evidence.csv) before designing a study.
These are open questions, not claims of novelty.

- **How often is a false positive the only evidence for a reference?**
  The [controlled study](transfer/corrections.md) establishes the mechanism.
  Follow the [single-deletion protocol](literature/README.md#can-removing-one-harmless-prediction-expose-a-different-identity)
  on another sample. Count benign deletions, actual spelling collisions
  and prior coverage separately. Keep deliberately constructed collisions
  separate from ordinary cases.

- **Can a better detector make the final output worse?** Replicate the
  [disjoint prediction experiment](observations.md#removing-only-predictions-outside-the-annotations-can-expose-a-name)
  and the [combined predictions experiment](observations.md#adding-predictions-can-reduce-the-coverage-of-the-final-replacements)
  on new layouts and another local system. Compare removing predictions
  before resolution with filtering the final replacement spans. Trace
  overlaps and repeat evidence. Find conditions under which the effect
  disappears.
- **What do totals hide?** Report paired counts of newly exposed and newly
  protected values. Group uncertainty estimates by independently authored
  incident or template family. Check how results change when each family
  gets equal weight and when the largest one is omitted.
- **Does a laboratory result transfer to deployment?** Compare native
  inference, WebAssembly replay and both built workers using identical
  inputs. Check actual output and replacement ranges after incremental
  edits, cold starts and large pastes. Follow the [timing protocol](timing.md)
  for separate quiet measurements.
- **How far do the findings generalize?** Refresh the literature search before
  claiming novelty. Compare against other offline redaction systems under
  matched entity definitions. Document unsupported types, model settings
  and how each system treats ambiguous input. Include counterexamples and
  the limits of synthetic data.

## Completed studies and follow-up questions

### December 23 · Manuscript revisions and output checks

- [Corrections](revision/corrections.md). Eleven reversible losses held.
  One other line changed despite stable coverage. A final equality check
  restored all 18 incomplete requests but preserved the collateral
  losses. Before proposing it for Desktop, test sequential corrections,
  changed input and export state with both controls.
- [Terminal styling](revision/terminal.md). Individual highlights
  revealed a desktop reversal hidden by changing them together. The
  example that scrolled a preceding line depended on one fake. Next
  compare a second emulator and wrapped lines on a fixed set of
  synthetic formatter outputs. Check command intersections in source
  coordinates even when the parsed output commands look right.
- [Reproduction and scope](revision/README.md). Both manuscripts are
  revised working drafts. Decide on each publication separately.

### December 22 · Two unpublished manuscripts and desktop replication

- [Identical Terminal Styling, Different Protection](drafts/terminal-styling.md).
  The [formatter study](transfer/terminal.md) separated the effects of
  adding color, swapping parameters and mapping plain predictions back
  to colored text. Test diverse formatter output in fresh incidents,
  including controls that move the cursor and nested escaped values.
- [When Removing a False Positive Exposes Sensitive Data](drafts/false-positives.md).
  [Independent cases and Keep](transfer/corrections.md) isolated the
  contribution of repeat evidence. The public benchmark had no matching
  spelling collisions among technical selections. Test whether reviewers
  understand the scope and collateral effects of a correction.
- [Protocol, evidence and reproduction](transfer/README.md). Both
  manuscripts need editorial review and a separate publication decision.

### December 22 · Model choice, repeat evidence and reproducibility

- [Alarm budgets](budgets/README.md) reversed the development ranking.
  The per-label choice failed to retain its advantage on Edition 2.
  Recheck on independently authored cases after fixing application costs.
- [Equivalent commands](style-order/README.md) changed coverage even
  when the sensitive text was untouched. The [program follow-up](transfer/terminal.md)
  found that plain-input projection still damaged records.
- [Runtime differences](runtime-flow/README.md) reached the export
  through lone-score thresholds and distant repeats. Compare the same
  540 inputs on another host only when explicitly requested.
- [Repeat discovery](repeat-evidence/README.md) and local masking could
  be separated using an oracle. A [quotes-based selector](transfer/corrections.md)
  exposed personal uses in the same positions. Single and pair deletions
  produced no public-panel losses. Keep the stress cases separate.
- [Program wording and ownership](help-observer/README.md) distinguished
  propagation from an effect carried by the proposal list itself.
  Test previously unseen templates, candidate priors and missing arguments.
  Coverage alone did not establish a correct link.

### December 21 · Independent validation of separator restoration

The [frozen study](separator-protocol.md) changed 860 of 18,432
synthetic inputs. It released punctuation inside 89 private labels
and broke 876 of 883 Keep actions. Both [Electron workers](separator-validation/worker.json)
matched replay. The [notebook](observations.md#restoring-punctuation-can-break-keep-without-changing-a-single-fake)
records why the original range matters. Treat both panels as open
development data from now on.

### December 21 · Crossing replacements and separator recovery

The [seven policies](crossing/README.md) separated name coverage
from syntax restoration. Moving a match released 56 marked units.
Taking the union kept them covered but still damaged 1,569 controls.
The [notebook](observations.md#fewer-crossing-predictions-can-mean-worse-displacement)
records the displacement experiment and how repeat propagation can
reconstruct a removed error. The output-only repair preserved the
measured mappings and matched [Electron](crossing/worker.json).
The [subsequent validation](separator-validation/README.md) rejected it.

### December 21 · Independent validation of single-name expansion

The [frozen candidate](extension-protocol.md) repaired one partial
employee name and expanded 30 technical labels in operations logs.
It changed no client inputs. The [study](extension/README.md) reports
both panels, two salts, the Electron subset and a separate historical
audit. The [notebook](observations.md#an-exact-name-prediction-can-still-be-unusable-for-expansion)
explains why 958 exact aligned predictions yielded no client repairs.
Keep the candidate out of production.

### December 21 · GLiNER boundary repairs and false positives

The [six screens](boundaries/README.md) compared grid compaction,
visible-text inference, partial-match repair and competing labels.
A [narrow extension](boundaries/README.md#boundary-repairs) covered
30 partial misses in 28 inputs without newly masking unmarked text.
The [role audit](extension/README.md#worker-and-historical-checks)
found three organization mentions rendered as people.
The larger repair increased unmarked replacements. Every policy that
cleared alarms and ran on all 17 suites exposed marked text somewhere.
The [threshold sweep](boundaries/README.md#could-a-higher-technical-score-alone-be-enough)
found no useful cutoff without losses.
The [notebook](observations.md#a-stable-false-alarm-count-can-hide-more-damage-in-the-same-documents)
records why alarm counts and changes to individual offsets disagree.

### December 21 · GLiNER source coordinates

The [frozen diagnostic](coordinate-protocol.md) and [results](coordinates/README.md)
trace individual gains and losses, check the original Electron records
and separate Nym selection from resolver settings. The [upstream
reproduction](coordinate-upstream.md) exercises the two related
JavaScript decoders with the same tensors. The next comparison needs
a repair that also addresses the newly exposed source offsets.

### December 21 · Repeat evidence and measurement

- [Historical stage replay](replication-history.csv) shows that the
  direction of a change can be more stable than the final winner.
  The [fresh comparison](sealed-results.md) replicated the direction
  of change under both weighting choices. It did not replicate the
  primary reversal. One family affected the final winner without
  contributing to the change in gap.
- [Correct additions](sealed-results.md#adding-a-correct-prediction-can-uncover-a-later-reference)
  exposed a later reference in two placements of one incident. On new
  development cases, isolate the effect of a leading extra word on
  repeat evidence. Include true middle names, unrelated labels and
  ambiguous first names. Check deletions separately.
- [Disjoint additions](repeat-interventions.md) reproduced remote losses
  on three adapters. Test preserving distinct pre-merge evidence while
  retaining joined names. Check mixed content and mappings before any
  production change.
- [Template observer](observer-study.md) improved over the fixed guess
  on two of four variable diagnostics. Test several independent words
  per program, collisions inside variable arguments and wider candidate
  sets before making a broader disclosure claim.

### Earlier studies

- [Blinded desktop follow-up](desktop-transfer.md) compared 96 new
  incident pairs under six frozen settings, checked worker lifecycle
  and replay parity, and tested the time and coverage costs of a
  second reading. The model decision remains unchanged. The review
  score is exploratory and needs a fresh workload test.

- [Desktop selection and pipeline ranking](desktop-choice.md#current-recommendation)
  compared frozen predictions and live workers, measured window reuse,
  rejected three variants for quoted values and repaired control escapes
  in embedded JSON. The open questions are in the next desktop session.

- [Repeated ticket blocks](ticket-scope.md#compression-changed-sensitivity-in-opposite-directions)
  increased the desktop model's sensitivity to distant declarations
  when condensed, while fewer final masks reacted. Repeat the demo's
  order comparison on new dialogue with matched token counts. Include
  technical labels and measure both gains and losses.

- [Worker edit histories](worker-edits.md#clearing-the-window-cache)
  reproduced every result with the window cache cleared. Vary window
  placement while holding the text fixed. Test cancellation separately
  before generalizing to rapid edits.

- [Styled assignments](styled-assignments.md) recovered 39 desktop
  WebAssembly separators without changing any other pseudonym on those
  inputs. Test syntax repairs against genuine embedded assignments and
  wider predictions before extending them to other delimiters.

- [One exact prediction at a time](exact-additions.md#results) uncovered
  no marked units in the disjoint group. Two partial overlaps lost
  coverage elsewhere. Reproduce this on separately authored examples,
  including compound speakers and repeated short mentions. Check
  terminal delimiters when the raw and visible scans disagree.

- [Adding one unrelated line](review-appendix.md#results) changed
  review rankings with the original decisions fixed and changed which
  documents actually had errors when both models reran. Evaluate the
  two effects separately in future review experiments.

- The [full regression panel](shipping.md#full-regression-panel-through-the-name-list-change)
  concentrated safety gains in two terminal suites. Measure per-incident
  changes on independently sourced formats before estimating adoption
  benefits from the pooled counts.

- [Fixed-width separators](separators.md#results) affected different
  records before and after resolution despite nearly equal totals.
  Check standalone partnerships and lists in actual directory formats.
  Ticket fragments classified as one address still lack a reliable
  boundary. Compare full records with their column headers intact.

- [Empty assignments](empty-lines.md#results) hid child fields. A
  second reading also introduced preserve rules inside some sensitive
  values. [Extending company fields](bare-lines.md#results) after repeat
  resolution preserved abbreviated mentions. Test whether abbreviations
  refer to the same organization before linking their fakes. A trailing
  number alone could not distinguish addresses from retry counts.

- [Second-pass masks](second-pass.md#results) completed partial names
  while expanding existing technical alarms. [Explicit declarations](accents.md#results)
  improved agreement without another model call. Check ambiguous
  capitalization using both Weiss and Weiß in one document, and measure
  how often syntax extending past a name prevents reconciliation.

- The [built workers](shipping.md#checking-the-field-and-printer-repairs-in-the-built-apps)
  matched Node WebAssembly on the field and printer panels, including
  the [second worker study](shipping.md#verifying-name-and-continuation-fields-in-the-built-apps). Repeat
  the checks on another CPU architecture and with edited documents
  that reuse only some of the previous inference windows.

- The [runtime comparison](context-runtime.md#results) and
  [score interventions](context-runtime.md#what-changed-when-we-exchanged-scores)
  traced 136 differences to individual cutoffs. Changing the organization
  cutoff affected personal coverage. Check cross-type dependencies on
  richer forms and businesses without a legal suffix.

- [Localized name fields](localized-fields.md#results) improved coverage,
  mostly for names present in both dictionaries. The first-name controls
  exposed damage to actions that validation messages missed. Cross
  independently authored local actions with unfamiliar names, including
  words that double as surnames. Measure the action separately from the
  rest of the line.

- [Node output](node-records.md) separated incomplete fields, damaged
  schemas and inconsistent pseudonyms. The [55-suite replay](shipping.md#regression-panel-through-4471394)
  barely exercised the new formats. Try other printers and check the
  remaining command and failure-message alarms against matched identities.

- [Document review budgets](review-budget.md#results) changed the
  preferred policy across eleven adapters. A score that counts probes
  adding coverage beat symmetric changes for whole misses at the primary
  budget. On [mixed documents](mixed-review.md#results), the usefulness
  of a second model depended on direction. Measure review time separately.

- [Matching surname interventions](ticket-scope.md#which-prediction-changes-explain-the-losses)
  separated label, score and endpoint failures. Four proposed
  [conversational rules](ticket-scope.md#the-original-controls-missed-the-cost-of-the-new-rule)
  failed on software references. Cross grammatical subject and implied
  recipient in independently written text before reconsidering them.

- [Equal-length suffixes on eleven models](matched-context.md)
  separated raw mask changes from final ones. Check
  [runtime transfer](context-runtime.md) on the same inputs. See the
  [review study](review-budget.md) for rankings without gold locations.

- [Splitting at known ticket boundaries](ticket-scope.md#splitting-at-a-known-boundary)
  exposed dialogue references on the demo and with rules alone. Test
  layouts where record boundaries can be inferred independently. Score
  ambiguous targets under both readings, including when a remote owner
  is the only evidence for an identity.

- [Attribution under record reversal](ticket-scope.md#local-attribution-results)
  recovered local links in direct conversation without moving the masks.
  Test explicit references to the other record and cases where neither
  person is the intended referent. Measure abstention on ambiguous ties.

- [Names in uncased scripts](observations.md#correcting-an-identity-key-can-make-apparent-agreement-worse)
  recovered direct references and corrected a mapping collision. Check
  technical referents in conversational contexts, mixed scripts, competing
  declarations and alternative salts. Count links broken by a retry.

- [Character boundaries](observations.md#repairing-character-boundaries-too-early-can-expose-a-name)
  improved when semantic predictions were expanded after filtering and
  overlap resolution. Diagnose splits that survive without a model.
  Compare grapheme boundaries across the shipped runtimes.

- [Direct references and name order](observations.md#reversing-a-name-can-reveal-a-hidden-weakness-in-a-precision-check)
  improved the demo and rules in short exchanges. Test alternative name
  orders and technical referents in languages without capitalization.
  Check whether two same-name people acquire the wrong link across tickets.

- [Independent changes to service, command and layout](service-cross.md)
  removed the clean-alarm gain whenever any one factor fell outside
  the matcher. Try naturally generated software records prepared without
  checking vocabulary or syntax membership first.

- [Single technical prediction deletions](observations.md#correcting-one-technical-prediction-can-expose-a-name-on-another-line)
  isolated repeat propagation in deliberate collisions. Collect independent
  readings of plausible names and test whether two redundant predictions
  together protect a reference that neither protects alone. Check whether
  separating local masking from repeat evidence preserves genuinely
  sensitive references without revealing a link through fixed wording.

- [Program wording and surnames](observations.md#literal-survival-and-loss-of-name-coverage-can-disagree)
  compared recovery from a known message with literal survival and annotated
  positions. Test partial knowledge of messages, different software and
  localized output. Measure genuine surname references separately.

- [Model comparison](../evaluation/v1/README.md) and
  [independent comparison](../comparison/README.md) measured individual
  models and complete pipelines. Recheck deployment costs before changing
  defaults.
- [Precision](precision.md) and [transfer](transfer.md) measured false
  alarms and damage in mixed documents. Carry the paired coverage checks
  into every new study.
- [Timestamped logs](timestamped-logs.md) compared speakers, event headings
  and readings. A real speaker can still share a name with a measurement.
- [Services, UI commands and technical labels](service-pairs.md) tested
  role changes and reordered records. Next, try localized controls,
  real-word service names in free-form chat and several intervening
  fields.
