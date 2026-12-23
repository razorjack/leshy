# When Removing a False Positive Exposes Sensitive Data

_How keeping a CPU profile uncovered a chat handle_

_Working draft v0.4 · December 23, 2026 · Unpublished · [Revision history](../revision/README.md#manuscript-history)_

## Abstract

Can correcting a false alarm expose a name elsewhere in the same
document? We tested the GLiNER X-Small pipeline in Leshy Desktop
0.9.2 on 48 synthetic cases. In replay, 582 of 629 single-prediction
deletions could reduce protection on another line. Twenty-one did,
across nine cases.

We then tested the document-wide **Keep** setting in the desktop
worker. In 153 trials, the other line contained a previously protected
reference spelled without the space or using only the last word.
Eleven references became entirely visible, across seven of the 44
cases represented. In replay we returned the original match to repeat
detection alone. That restored the entire scrubbed line in all eleven
trials while leaving the correction in place.

A broader benchmark offered 103 possible technical corrections but
no opportunities to test these spelling collisions. Of 1,333 possible
actions overall, 18 left some selected text covered, including 16 with
unchanged worker results. In a deliberately constructed case, a
correction gave two different people the same displayed name.

## The correction

A developer scrubs a support ticket before sharing it. This is a
synthetic example of the input.

```text
vmctl: CPU profile 'Ivy Bridge' rejected for guest ci-08 (missing feature: aes)
09:12 <Bridge> I can move the guest to the other rack after lunch.
```

The CPU profile belongs in the bug report. The chat handle belongs
to a person. Here is what Leshy Desktop returned with our test salt.

```text
vmctl: CPU profile 'Victor Champlin' rejected for guest damian (missing feature: aes)
09:12 <Champlin> I can move the guest to the other rack after lunch.
```

The developer clicks **Keep** on the CPU profile. The profile returns,
and so does the chat handle.

```text
vmctl: CPU profile 'Ivy Bridge' rejected for guest damian (missing feature: aes)
09:12 <Bridge> I can move the guest to the other rack after lunch.
```

The second line never contained the string `Ivy Bridge`. Why did it
change?

We reproduced this interaction using both the Text and Table controls
in Leshy Desktop 0.9.2. Undo restored the previous output. We also
found it in a ticketing example. Restoring `Will Call` as a pickup
method exposed `WillCall` in a chat transcript. The missing space
matters because it rules out a simple explanation. The software could
not have found that handle by searching the transcript for the selected
string.

The error had two parts. Leshy mistook a technical term for a name.
It then used that guess to find something we actually wanted it to
hide. We could separate the two decisions in replay.

## One prediction can do two jobs

Leshy proposes sensitive ranges using a local model and rules. It
combines competing proposals, applies exceptions and decides which
ranges to replace. At this point it also has useful evidence for a
second pass. If a log contains a full name in a well-labeled field,
a later reference may use only the surname. Looking for variants
can protect the second occurrence even if the model missed it.

Consider a button labeled `Max Power` and a person named Max Power.
If the button is the only convincing match, that match can supply
the evidence that lets the second pass find the person. The software
can make a good decision elsewhere for a bad reason.

Only the first operation below is available to a reviewer in Desktop
0.9.2. The others let us isolate what happens inside Leshy.

- **Keep a value.** Click the replacement in Text or choose Keep in
  the Table. The exception applies to that value throughout the document.
- **Delete a prediction.** In replay we remove one model proposal.
  Other proposals and rules can still protect the same text.
- **Exchange evidence.** With Keep on or off, we change only which
  matches at the selected occurrence reach repeat detection.
- **Suppress a final replacement.** With Keep off, we remove one match
  or all exact matches after repeat detection, before generating fakes.

We also compare that last operation with restoring the selected text
in a copy of the already generated output. The distinction matters
when generating one fake depends on which other values need replacing.

## Does this happen beyond the first generator?

We first built a [stress test](../repeat-evidence/README.md) from 24
technical labels. It included buttons, logs and CSV headings, with a
personal reference elsewhere. For each eligible model proposal on the
technical text we removed that proposal alone. We recorded losses at
the reference, including partial ones. With GLiNER X-Small, 656 of
7,612 deletions lost coverage. No loss occurred in the 1,927 trials
with an unrelated reference. This first study counted every position
in the annotated name, including spaces. In the new study we counted
only letters and numbers so a change to whitespace alone could not
qualify as a loss.

The result gave us a mechanism worth investigating. The examples also
reused a small vocabulary, and a phrase like `Payment Gateway` makes
an unlikely personal name. Thousands of permutations could not tell us
whether we were depending on a few particular words.

For a second study, three AI agents each wrote 16 cases. They covered
[interfaces](../../../scripts/studies/independent-ui.json),
[operations](../../../scripts/studies/independent-ops.json) and
[data systems](../../../scripts/studies/independent-data.json).
We asked for collisions, supplied a schema and instructed
them to avoid detector code and outputs. They used the same model
family in separate sessions. We [froze the design](../transfer-protocol.md)
and examples before inference. Each case included a technical use,
a personal use in a similar setting, a separate reference line and
an unrelated name.

In the technical condition we varied the reference and the line order.
A person could appear with the exact spelling, with the space removed,
with only the last word or with an unrelated name. These choices give
384 documents from **48 source cases**. The personal counterparts were
reserved for testing whether an automatic correction would know when
to leave a replacement alone.

### Deleting one proposal at a time

We excluded documents where a proposal crossed the technical line's
boundary. We tried every remaining proposal inside that line, even
when it missed the label itself. The model ran before the experiment.
We held the other decoded predictions and their order fixed. For Nym
the deletion came before the policy that selects which predictions
to pass to the engine. A loss means
that a previously replaced letter or number in the reference became
visible. A trial was at risk only if at least one such character had
been covered.

| Pipeline               | Deletions | At risk | Trials losing coverage | Source cases affected | Unrelated losses / at risk |
| ---------------------- | --------: | ------: | ---------------------: | --------------------: | -------------------------: |
| Desktop GLiNER X-Small |       629 |     582 |                     21 |                     9 |                    0 / 142 |
| Demo Newmean Small     |       211 |     171 |                     44 |                    18 |                     0 / 44 |
| Experimental Nym Small |       310 |     286 |                     16 |                     9 |                     0 / 81 |

The systems proposed different edits. A system that never touches
a caption has no opportunity to fail this test on that caption. The
three pipelines share code for finding repeats. These counts cannot
rank their safety.

For desktop GLiNER, 258 trials had a related spelling, some previous
coverage and a deleted proposal overlapping the technical label.
All 21 losses came from that subset. In each one the deletion improved
the label and took the other reference from fully replaced to entirely
visible. Fourteen of the 21 restored the whole technical line.
Four interface cases, four operations cases and one data case
were affected. Five of the 48 new cases reused a label from the earlier
generator. None of the nine affected cases used one of those labels.

We then kept all proposals and withheld just the overlapping evidence
from repeat detection. For every loss in this study, the same letters
became visible as after deletion. This correspondence was less complete
in the first generator, where [20 Newmean trials](../repeat-evidence/README.md#separating-local-replacement-from-repeat-discovery)
lost different sets of positions. That distinction is easy to miss if
the test asks only whether something went wrong.

### Can removing evidence improve protection?

Suppose we add one prediction without changing the text or the order
of any other predictions. Can a letter that was protected elsewhere
become visible? If so, deleting that prediction should bring the
protection back.

We found [four such gains](../revision/gains.json) with Newmean, from
two source cases. In one, a calendar showed the holiday `May Day`.
A separate line said `Day changed Maybe to Going.` Leshy left the
person's name visible. Deleting the prediction on `May` shortened
the match passed to repeat detection from `May Day` to `Day`. That
was enough to hide the name on the second line.

All four gains occurred outside the 171 Newmean trials at risk of
losing coverage. Each reference was entirely visible to begin with.
Counting only trials with something to lose would miss every gain.

Simply withholding the old match did nothing in all four trials.
Supplying the shorter match without deleting the prediction reproduced
each gain. Returning the old match after deletion erased each gain.
Two cases are enough to show why neither direction of change can be
assumed. They tell us little about how often either one occurs.

## What happens when someone clicks Keep?

A developer deleting a proposal and someone clicking Keep can affect
different parts of the pipeline. We tested the actual setting in a
[follow-up](../transfer/follow-up.md). We included every technical
document where a final replacement covered exactly the intended label.
That gave 347 requests across 47 source cases. For each request we ran the
desktop worker without the exception, with it and with it removed again. All 1,041
worker results matched the [local replay](../transfer/keep-worker.json).
We tested the two opening examples separately through both interface controls.

| Reference        | Eligible requests | Some previous coverage | Fully covered → entirely visible |
| ---------------- | ----------------: | ---------------------: | -------------------------------: |
| Exact same value |                92 |                     92 |                               92 |
| Space removed    |                89 |                     86 |                               10 |
| Last word        |                81 |                     67 |                                1 |
| Unrelated name   |                85 |                     85 |                                0 |

All 92 exact matches behaved as the value-wide setting specifies.
If someone keeps `Max Power`, the same text can appear in both the
button and the transcript. A useful interface should make that scope
clear.

The other eleven losses are harder to anticipate. Of 153 joined or
last-word references with some previous coverage, eleven became
entirely visible. They came from seven of the 44 source cases
represented in those trials. The selected string was absent from
the entire reference line in every loss.

### Did deleting a prediction and clicking Keep agree?

Our first draft counted two apparent disagreements. Both were line
orders of the same example. We could delete a prediction on `Fox`,
but neither document offered Keep on the full label `Kit Fox`.
We had compared an observed loss with an unavailable action.

We [matched the trials](../transfer/corrections.md#matching-deletion-to-keep)
where both actions targeted exactly the same technical range.
Of the 153 opportunities above, 152 qualified. Both actions lost
coverage on the same eleven references and neither lost coverage on
the other 141. The result was different for identical spellings.
Keep exposed all 91 comparable references within its value-wide scope.
Deleting the prediction exposed eight. We do not know which occurrences
a reviewer would have wanted to release.

The exposed text could even come **before** the correction. In eight
trials the label came first. In three others the personal reference
came first. Those three were reversals of pairs that failed in both
orders. There were eight distinct combinations of source case and
reference spelling across the eleven trials. A preview that showed
only changes below the selection would miss part of the problem.

## Giving the evidence back

An overlap between two lists of errors is weak evidence for a shared
cause. We [ran a second experiment](../transfer/keep-plan.md). We
recorded what Leshy would pass to the code that finds repeats, with
and without Keep. Then we exchanged just the evidence at the selected
occurrence. We left the rest of the input, the model predictions and
the Keep setting for that run alone.

![Four runs isolate the two decisions. Keep controls the local label. Evidence supplied to repeat detection controls the other spelling in all eleven losses.](keep-evidence.svg)

_Figure 1. The first two rows reproduce desktop behavior. The lower
rows intervene at the call to repeat detection. Each row describes
the same eleven trials from seven source cases. [All 347 trials](../transfer/exchange.csv)._

In all 255 trials with nonidentical references, each exchange
reproduced the opposite run's other line. In all eleven losses,
withholding the local evidence while still replacing the technical
label exposed the other spelling. Giving the evidence back while Keep
remained active restored the entire earlier scrubbed line, down to
the same fakes.

Of the remaining 244 lines, 243 stayed identical.
**One line changed even though the reference stayed protected.** The
person `AugustFreitag` remained `Myra`. A separate occurrence of
`Freitag`, German for Friday, changed from `Pfeffer` to `Mayer`.
A test of the person's name alone would miss the change to the day.

We checked [all four line hashes](../revision/lines.csv) per request.
Passing each run its own evidence again left every output unchanged.
In 124 trials we could also withhold a match outside both the selection
and the reference. None changed the reference's coverage. Three changed
other text on its line.

The identical spellings provide a useful check on this explanation.
Withholding evidence alone exposed ten of those 92 references. Giving
the evidence back with Keep active left all 92 visible. The instruction
to keep the identical value still applied. The intervention isolated
a dependency without overriding the instruction.

## Why an automatic exception is hard

The experiments so far told us which text was technical. A real
redactor has to decide. Consider two fields from the ticketing case.

```json
{ "pickupMethod": "Will Call" }
```

```json
{ "pickupContact": "Will Call" }
```

We tested the technical and personal readings in separate inputs.
We tried a simple rule after repeat detection. Restore a two-word
value inside matching quotes if no replacement crosses the boundary.
Under desktop GLiNER it improved 151 technical views. **Every one**
had a personal counterpart where the rule exposed previously covered
letters. One further personal view lost coverage, for 152 across
19 source cases. The same pairing held for all 103 Newmean and 138
Nym repairs. These were deliberately conflicting uses of the same
label. The separate reference lost no coverage. Quotation marks alone
could not distinguish these uses.

A narrower rule required a key from a fixed list including `button`,
`label` and `service`. It improved eight views and exposed zero private
values. All eight views came from one example. The rule matched no
personal counterpart and reached none of the nine source cases with
a desktop deletion loss. We learned very little about its safety.

There is a different option when a reviewer supplies the boundary.
We simulated restoring only the selected final occurrence. In all
347 trials, under each of two salts, every other replacement retained
its source range, type and fake. We also checked the actual spelling
on the other line. A local correction revealed no additional reference
there. This experiment assumes the input has not changed. We have
not tested how a selection should follow an edited document.

There is a further limitation. A visible `Ivy Bridge` can still tell
a reader something about the handle `Bridge`. In the baseline output
the fake surname also linked the two. Replacing the right characters
does not establish that the reader cannot infer the original.

## What could a reviewer see before accepting a correction?

A preview could separate two questions. How often does the selected
value occur? Which _other_ replacements will disappear or shrink?

We [simulated a preview](../transfer/review-plan.md) using only the two
sets of source ranges on a fixed document. First group the replacements
whose text exactly equals the selection. For every other old range, show
it if any previously covered letter or number is about to become visible.
Once both results exist for the same revision, this comparison needs
no further model call. We count newly visible positions inside the
original exact-value group separately from those elsewhere. Those
boundaries describe the software's behavior. They tell us nothing
about the reviewer's intent.

On the collision set the preview would have shown 14 additional ranges
across the eleven different-spelling losses. It would have listed both
exact occurrences in each of the 92 identical cases. This checks our
accounting. A comparison of coverage will, by construction, find lost
coverage. It cannot tell which changes a reviewer will care about.

We therefore kept a separate result for the [public benchmark](../transfer/corrections.md#what-else-became-visible).
Its 96 incidents and their clean partners were written for a broader
evaluation. We replayed each distinct replacement string once per
document in five renderings.

- Of 103 corrections inside marked technical terms, three would have
  triggered the additional preview. **None exposed a marked sensitive
  position.** The earlier desktop study also found no such loss in
  192 single-proposal deletions on this panel.
- Of 464 requests on clean documents, twelve would have triggered
  a preview. They involved seven source cases. Restoring `Retry Queue`
  brought back eleven instances of `queue` in repeated diagnostic
  lines in one example. Grouping identical strings would reduce 32
  additional ranges to twelve entries across the clean requests.
- We also tried selecting values that already included sensitive text.
  In two renderings of one incident, a second copy of the same company
  name became visible under a replacement with different boundaries.
  The selected string occurred literally in both places. That rules
  out treating these as further examples of the missing-space effect.

**How many chances did the benchmark have to catch this failure?**
We went back and [checked the text](../transfer/corrections.md#did-the-benchmark-contain-this-kind-of-collision).
Only twelve of the 103 technical corrections had a scored sensitive
mention on a different line. None of the 103 matched any sensitive
mention in the same document by exact spelling, joined spelling or
last word. Even a search for a single shared word or number found
none. The same was true of all 152 complete technical labels in
the original plain examples, before selecting any replacements.

The benchmark tested many corrections but gave us **zero direct tests
of these spelling collisions**. Its reassuring total says little about
the risk when one occurs. And these were possible actions. We have no
measurement of which ones people would choose, whether the preview
would prevent a mistaken export or how much review people would accept.

### Did the selected correction work?

We found a reason to include the selection itself in the preview.
On 16 of the 1,333 possible benchmark actions, the desktop worker
returned exactly the same result after Keep. We tried each through
both [interface controls](../transfer/review-controls.json). The app
listed the value as kept. The displayed result was unchanged when checked.

Two more actions changed the output without fully restoring the
selection. In one, 29 of 58 UTF-16 code units across two equal occurrences
remained covered. In the other, the entire selection stayed covered
while text elsewhere changed. All 18 came from
seven benchmark incidents. In every case the range the reviewer saw
was absent from the candidate list at the point where Leshy first
checked Keep. In 17 cases a matching range existed after merging.

We tried [two interventions](../transfer/corrections.md#can-the-app-keep-the-selected-text)
on the same documents. Protecting the selected ranges earlier fixed
all 18 local failures. All eleven losses on different spellings
persisted in the collision study. Removing only the final replacements whose
complete text equaled the selection restored the selected group and
preserved every other range, type and fake. But that new definition
leaves a longer replacement alone even if it contains the chosen words.
It would also restore both exact matches in the button example.
These results depend on the input. Two further checks changed how
we would design the correction.

### A formatting command can decide whether Keep works

On a clean log, Leshy replaced `sn HEAD` in `git shortlog -sn HEAD`.
Keep left the fake in place. We appended a terminal style reset after
the last character and replayed the same predictions. This time the
selected text came back.

The [styled path](../../../src/core/detect/terminal.ts) checks for an
exact match against Keep again after it maps the replacements back to
the source. The plain path skips this last check. On the original
inputs, forcing that check on restored all 18 incomplete selections.
Four actions [released 82 more marked characters](../revision/corrections.md#what-exactly-did-the-reviewer-authorize)
inside the selected groups.
The check left both losses outside the selected groups on the benchmark
and all eleven losses on different spellings in the collision study.

The reset let us test that path in isolation. We [compared only
actions](../revision/corrections.md#the-trailing-reset) where all
starting replacement ranges and selected ranges stayed the same.
With the original predictions, 17 of 18 failures qualified. All 17
worked after the reset and failed again when we disabled the final
check in replay.

With fresh predictions, twelve qualified. All twelve worked, and
eleven failed again with the check disabled. Even our opening
`sn HEAD` example no longer qualified. Leshy now left `sn` visible
and replaced `HEAD`. The reviewer could no longer select the same
text. We would not recommend appending a reset as a workaround.

### A stable range can acquire the wrong name

Leshy tries to avoid generating a fake equal to a value it is replacing.
Removing a replacement before generation changes that list. We built a
[deliberate collision](../revision/collision.json) by taking the fake
for `River` in isolation and using it as a second person's name.
With a fixed test salt, the rules alone produced the following results.

| Input                 | Before Keep         | Keep the second name  | Restore only its output text |
| --------------------- | ------------------- | --------------------- | ---------------------------- |
| `first_name=River`    | `first_name=Bruce`  | `first_name=Chadrick` | `first_name=Bruce`           |
| `first_name=Chadrick` | `first_name=Kristi` | `first_name=Chadrick` | `first_name=Chadrick`        |

Once we kept the second name, `Chadrick` became available as a fake
for the first. Even removing just the final selected replacement before
generation produced the duplicate. Restoring the second name in a copy
of the **already generated** output left `Bruce` alone. The three
corrections covered exactly the same source positions.

In two temporary profiles, we built a separate pair using the app's
own generated name. With [both desktop controls](../revision/ui.json),
the duplicate reached Copy. Our test intercepted the clipboard write.
Undo restored the earlier output. A reader might take the two names
to refer to one person. We measured neither that inference nor the
frequency of such collisions. A preview of newly visible positions
alone would tell us nothing about the change to the first person.

## Implications for evaluation

A false positive can be the only evidence for a correct replacement.
Before adopting a precision improvement, compare the whole document
before and after the change. Track the values that became visible
separately from those newly protected. Include private uses of the
same text, unrelated controls and examples where the first match
is also the only clue. Try the actual correction a person can make.

There is precedent for each part of this approach.
[Neamatullah et al. (2008)](https://link.springer.com/article/10.1186/1472-6947-8-32)
describe rescanning clinical text using names already identified.
[Liu et al. (2010)](https://www.vldb.org/pvldb/vol3/R52.pdf) explicitly
consider how removing false positives can also remove correct extractions.
Here a reviewer can trigger that dependency by correcting one label.
We can reverse the effect on a differently spelled reference while
leaving the correction in place.
[Peterson (2026)](https://knowledge.uchicago.edu/records/mss0n-a4g37)
studies how researchers review redactions in unstructured text. Our
experiments test what the software changes. We have no evidence here
about what reviewers notice.
[Xie et al. (2021)](https://aclanthology.org/2021.acl-long.515/)
study individual regressions during model updates. We held the model
fixed and varied one piece of evidence inside a single document.
The [Text Anonymization Benchmark](https://aclanthology.org/2022.cl-4.19/)
also makes the importance of covering all mentions of an entity
explicit. Our narrower measurements concern newly visible characters
and literal text on another line.

We can demonstrate the dependency in a shipping application and
reverse it under controlled conditions. We cannot estimate how often
it occurs in real debugging sessions. The independent cases were
deliberately constructed, several names are unusual and every model
used the same downstream engine. For the next benchmark we would count
opportunities for the failure alongside losses. A technical label,
a related spelling on another line and prior coverage of that spelling
all need to be present for this particular regression to show up.

[Original study](../repeat-evidence/README.md) ·
[Independent cases, controls and interventions](../transfer/corrections.md) ·
[Reproduction and worker verification](../transfer/README.md) ·
[Follow-up experiments and limitations](../revision/corrections.md)
