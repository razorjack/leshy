# What can one ticket tell Leshy about another?

## Protocol fixed before inference

Freeze the engine at `17b1fe7`. Test whether a declaration changes a
reference, a technical control or a genuinely ambiguous word in another
excerpt. A request identifier is evidence about context. The same person
can occur in different requests, and different people can appear in the
same request. We therefore assign the intended role independently of IDs.

The [fixture](../../scripts/studies/ticket-scope.ts) has three families
of 16 aliases each. They are surnames that double as common words, other
surnames and businesses whose short names resemble product labels.
Cross each with six authored layouts, both excerpt orders, four separators
and four relationships. The excerpts can share a request ID, use different
IDs, omit IDs or use different IDs with a second declaration next to
the target. This last condition puts two potential owners in competition.
The separator is a blank line, a quotation prefix, a trace or a repeated
diagnostic block. It changes both content and distance. Do not interpret
differences as a pure effect of token distance.

For each of 9,216 pairs, change only the remote field value. One declaration
matches the short form and the other names the next identity in the same
family. The local declaration, if present, always matches. These 18,432
unique texts share templates. Report by family and layout. The rotated
name can have a different length. No comparison assumes identical
tokenization.

- Two dialogue layouts require the short form to be hidden. A remote
  mismatch can leave the dialogue as the only evidence for an identity.
  With two matching owners the fictional caller refers to the local one.
- A button caption and a service name should stay visible, even if a
  distant person or company happens to have the same spelling.
- A log actor and a source field admit both readings. Report the cost
  of either interpretation on the same outputs. Never pool both as
  independent observations.

Run rules, GLiNER X-Small and Newmean Small under the [WebAssembly replay
setup](shipping.md#reproduction) with the normal configuration. Only the
last two require inference. Use identical decoded predictions for each
whole-document and split comparison. Score the exact source positions of
the target and every declaration. Count full, partial and absent coverage.
Compare changed masks within each matched and rotated pair, separately
before and after resolution. For exact person replacements, also check
whether the target equals the last word of the remote or local fake,
ignoring case. Count ambiguous matches to both separately. Use two salts
for the spelling check. This proxy can fail on collisions and retries.
Do not infer ownership for company names from word order.

As a diagnostic, split immediately after the first excerpt, retaining
the separator with the second. Resolve each side independently. Keep the
original model predictions and shift their offsets, excluding rows with
a prediction that crosses the cut from the split comparison. This uses
a known boundary that production lacks. It also removes other resolver
context and changes collision handling. It cannot establish the effect
of a single resolver rule. Count newly covered and newly exposed offsets
separately. Reject a production split that loses any marked offset even
if it clears many technical controls. A different experiment could
change the choice of owner while retaining all existing coverage.

## Splitting at a known boundary

A split prevented some unwanted replacements, but it also left
identifying text visible. We rejected wholesale splitting. The result
depends on both the model and the type of reference.

Each column below covers the 3,072 documents in which the remote
declaration matches the short form. A loss means at least one source
unit was covered in the whole document and exposed after splitting.
We kept semantic predictions fixed. All declarations stayed fully
covered. On rotated declarations the split never changed target
coverage. Neither salt changed these paired mask counts.

| Backend             | Dialogue losses / eligible | Technical labels with less masking / eligible | Ambiguous targets with less masking / eligible |
| ------------------- | -------------------------: | --------------------------------------------: | ---------------------------------------------: |
| Rules               |              1,776 / 3,072 |                                 1,776 / 3,072 |                                  1,360 / 3,072 |
| Desktop WebAssembly |                  0 / 3,071 |                                   343 / 3,072 |                                    526 / 3,071 |
| Demo WebAssembly    |                876 / 3,071 |                                 1,425 / 3,072 |                                  1,325 / 3,071 |

The desktop result would look favorable if we scored only the first
two columns. Of the 343 technical labels that became visible, 309
were button captions. All 526 affected ambiguous targets became
entirely visible too. This is a benefit if they are labels and an
exposure if they are names. On the demo the number of entirely visible
dialogue references rose from 460 to 1,257. Another 79 documents
account for the remaining net increase in partial coverage.

A different request ID did not resolve the trade-off. Among 768
matching dialogue cases per relationship, the demo lost coverage in
304 with the same ID, 298 with a different ID and 274 without IDs.
With a matching declaration beside the reference as well as a remote
one, the split changed no target mask for any role or backend. Identical
masks can still conceal [different owners](#local-attribution-results).

### A matching declaration can reduce coverage

Now compare rotated and matching declarations in the whole document,
allowing model predictions to change. On desktop 3,053 dialogue targets
were fully covered with a rotated declaration and 3,064 with a matching
one. The difference of eleven consists of 18 gains and seven losses.
All seven losses were complete misses, with the remote declaration first.
The affected surnames were `Read`, `West` and `Field`. In six cases
the model still covered the entire target but changed the overlapping
prediction from person to organization. One lost the prediction.
The resolver did not treat the two labels as interchangeable.

For example, the first dialogue layout with different request IDs
and a blank separator contains `I spoke with Read yesterday about the outage.`
With `full_name="Ana Page"` earlier, the desktop prediction at `Read`
was a person at 0.835. With `full_name="Hugo Read"` it was an
organization at 0.483. Only the first version hid the word. The name
swap changes several properties at once, including spelling and length.
These observations do not identify the model's reason for changing
its prediction.

On the demo, 1,013 matching declarations increased coverage of a
dialogue target and 36 reduced it. The surnames `Price` and `Case`
accounted for 32 of those 36 losses. There were 16 surnames in this
family. Counting documents alone would obscure that concentration.

Even the direction of the aggregate can be misleading. On desktop a
matching declaration reduced masking of technical targets in 141 pairs
and increased it in 112. With the resolver split it reduced masking in
418 and increased it in 46. The shared inference pass still saw the
remote declaration. Isolating resolution did not isolate the model.

### Which prediction changes explain the losses?

We selected all 43 dialogue pairs that lost at least one masked unit
after the declaration changed. This is a retrospective diagnosis.
For each direction, keep the destination text and all predictions
away from the target. Transfer the source predictions that intersect
the target, translating offsets relative to the reference. Require
identical text under each transferred prediction. With one overlapping
prediction on each side we also transferred every nonempty subset of
three properties. The label includes both type and detector. Range
means both endpoints. Scores are copied after model decoding, so
these combinations need not be predictions the model would emit.

The [interventions](ticket-intervention.csv) reproduced the donor's
target mask in both directions in all 43 pairs when transferring the
complete set of touching predictions. The mechanisms differed.

- Desktop had one missing prediction and six changed labels. Changing
  only the label back to person recovered all six. Changing only the
  score recovered four. Changing only the endpoints recovered none.
  In the reverse direction, changing the label alone caused two misses.
  For the other four, changing both label and score caused the loss.
  A property sufficient to repair an error need not be sufficient
  to reproduce it in the other direction.
- The demo had 32 cases without a touching prediction on the matching
  side. One of those had two on the rotated side. In the remaining four
  pairs the endpoints alone reproduced both masks. Changing only the
  score did not recover any of those four. A post-decoding score change
  cannot manufacture the 32 missing predictions.

To reproduce, copy [ticket-intervention.ts](../../scripts/studies/ticket-intervention.ts)
and [ticket-score.ts](../../scripts/studies/ticket-score.ts) from the
commit adding this section into the ticket comparison directory below.
Run the former with `wasm` and `demo-wasm` under the same timing wrapper.
Each CSV row shows the observed masks and the results of inserting
predictions from the other member of the pair. Each bit corresponds
to a source unit in the reference. Blanks denote inapplicable arms.
The hashes on each backend's first row cover all 3,072 dialogue pairs.

### Replacement spelling

On the demo, the technical target matched only the remote fake surname
in 903 of 1,335 comparable cases, versus 316 of 1,541 in dialogue.
Under the second salt these counts were 889 and 308. On desktop the
first-salt counts were 458 of 1,691 and one of 1,899. These are exact
spelling comparisons conditional on comparable replacements. They do
not prove a shared derivation. They omit business aliases and targets
with no exact replacement. An unrelated label can agree with a remote
person more often than an intended reference does.

### Reproduce the ticket comparison

Use the [local assets](shipping.md#reproduction). Commit `3232b3f`
contains the [scorer](../../scripts/studies/ticket-study.ts) and the
unchanged engine from `17b1fe7`. Run each backend with a separate run ID.

```sh
mkdir -p .benchmark/ticket-base
git archive 3232b3f src/core scripts leshy.config.ts | tar -xf - -C .benchmark/ticket-base
LESHY_LOAD=unknown LESHY_RUN=tickets-desktop \
  node --import ./scripts/record-timing.ts .benchmark/ticket-base/scripts/studies/ticket-study.ts wasm
```

The [results](ticket-scope.csv) use `rules`, `wasm` and `demo-wasm`.
Read one salt, arm and grouping at a time. `eligible` counts whole
outputs with no prediction across the cut. `target` and `declarations`
compare those outputs to `split`. The three `Effect` groups on the
`match` rows compare the rotated declaration to the matching one.
`lossRows` and `gainRows` count documents. `lost` and `gained` count
UTF-16 units. One document can have both. Digests on the first overall
dialogue row cover the entire backend run including both salts.

## Follow-up after the rules-only run

In the subset with two matching surname declarations, the default salt
linked 168 dialogue references to the more distant owner when that owner
came first. Swapping the order linked 168 to the nearby owner instead.
This motivates a narrower question. Can the engine preserve the mask
and improve who shares a fake?

Freeze a [second fixture](../../scripts/studies/record-owners.ts)
before testing attribution changes. It places two records next to one
another. Each declares a person. The record with the message declares
its intended referent, even when the other record comes first. Change
which record comes first and whether the two people share the component
in the message. Cross twenty name sets, given and family positions, six
layouts and six messages. There are 5,760 distinct inputs. The two
positions refer to the order in the record. The names, formats and
messages are visible to the rule author.

Measure direct conversation and narrative references separately. In
technical controls the label should stay literal. Never newly mask or
link a control. Compare exact replacement spellings to the corresponding
word of the local or remote owner's fake. Count previously correct links
that disappear, new wrong links and changes under record reversal.
Report agreement with both words separately. Count lost annotated
offsets in declarations and references, including partial losses. Check
the default salt and the second ticket salt. Use the same decoded
predictions for candidate and baseline. Keep the protected campaign
assessment separate.

The ownership assumption favors record locality by construction.
A reference to a person in the other record can be equally plausible.
Report what happens under that reading too. Neither spelling agreement
nor record locality establishes real-world identity.

## Local attribution results

The [owner comparison](record-owners.csv) uses the engine at `17b1fe7`
and the commit adding this section. Each contact arm below has 960 rows.
A local match means that only the local person's corresponding fake
word equals the exact replacement of the reference. The salt is the
default. The second salt gave the same number of additional local
matches in all six cells.

| Backend             | Shared component, local matches | Unique component, local matches | Shared component, remote matches | Owner switches on reversal, shared |
| ------------------- | ------------------------------: | ------------------------------: | -------------------------------: | ---------------------------------: |
| Rules               |                       312 → 504 |                       912 → 912 |                        300 → 150 |                          300 → 150 |
| Desktop WebAssembly |                         5 → 346 |                       194 → 908 |                            0 → 0 |                              0 → 0 |
| Demo WebAssembly    |                        61 → 279 |                       301 → 739 |                          28 → 13 |                            25 → 13 |

An owner switch requires a local-only match in one order and a
remote-only match in the other, among 480 pairs. Zero switches can
also mean a failed link in both orders. The desktop baseline illustrates
this problem. Of its 960 shared contact references, 946 matched neither
fake word and nine lacked an exact comparable replacement. Only five
matched the local identity.

In both salt runs, no existing local-only link was lost. All source
masks stayed identical on the fixture. The change left all narrative
and technical outputs unchanged, including their existing errors.
If the intended referent were the person in the other record instead,
the rule would lose 150 correct remote matches with rules alone and
15 on the demo under the first salt. The corresponding second-salt
losses were 156 and 15. Desktop lost none, but a newly linked local
person would still be the wrong owner under that reading.

### How the rule was selected

The first trial let a conversational cue link an exact person prediction
to the only matching declaration on its line or in its paragraph.
It gained 314 local matches in the demo's shared arm. It also changed
three desktop outputs containing `Admin` on the older ambiguous controls
and eight more with reversed name order. These changes linked a label
to a person without changing coverage. A second trial corrected only
a link already present on the final span. It changed no such controls,
but gained just 15 local matches in the demo's shared arm.

The [selected rule](../../src/core/detect/variants.ts) requires the
existing repeat logic to propose the exact word as the same name part
in a direct conversational context. This includes repeats that overlap
a model prediction and would otherwise be discarded. A unique matching
declaration on the same line takes priority, followed by one in the
same paragraph. Ties keep the previous behavior. The resolver can
still pick the first owner in an ambiguous paragraph. The selection
changes some pseudonyms while retaining their source ranges. The
generator and derivation scheme are unchanged.

The selected rule changed zero outputs on the older 576 ambiguous
controls and 9,216 technical cases from the two
[direct-reference sets](observations.md#reversing-a-name-can-reveal-a-hidden-weakness-in-a-precision-check)
on each of rules, desktop WebAssembly and demo WebAssembly. This is a
regression check after selection. A technical name used in conversation
can still be indistinguishable from a person.

### Reproduce the owner comparison

Use the [local model setup](shipping.md#reproduction) and the engine
versions above. Run the [scorer](../../scripts/studies/owner-study.ts)
with each of `rules`, `wasm` and `demo-wasm` and separate run IDs.

```sh
mkdir -p .benchmark/owner-base
git archive 17b1fe7 src/core leshy.config.ts | tar -xf - -C .benchmark/owner-base
LESHY_LOAD=unknown LESHY_RUN=owners-desktop \
  node --import ./scripts/record-timing.ts scripts/studies/owner-study.ts \
  wasm .benchmark/owner-base .
```

The CSV repeats aggregate rows by name, layout, position and order.
Do not add those breakdowns. Salt 0 is the public test default. Salt 1
uses `tickets-second-synthetic-salt`. A spelling change includes losing
or gaining an exact replacement. Pair metrics apply only to groups
containing both record orders. The corpus, prediction and output digests
on the `all` rows cover the complete run for that backend.

## Follow-up on the repeated diagnostic block

The long separator repeats one line 36 times. Leshy condenses these
lines before inference. All 4,608 long rows fit in one model window after
this step. The desktop splitter reports 32 to 58 words instead of 662 to 688. The demo tokenizer reports 41 to 80 IDs instead of 846 to 885,
including special tokens.

Before measuring the alternative, fix the comparison to all 2,304 pairs
in that arm. Keep both models, the engine at `17b1fe7`, the decoder
and the original text for resolution. Hide line boundaries only from
model preprocessing by changing line feeds to spaces. Require identical
desktop word tuples or demo token IDs and alignment offsets before
condensation. Verify the flattened input passes through condensation
unchanged. Reuse identical desktop windows with the worker's window
cache. Compare every 192nd prediction and its paired neighbor with
an empty cache.

For each order and role, measure how often rotating the remote identity
changes the target mask, before and after resolution. Separate pairs
where the rotation changes full token count. Changing a preceding
declaration can shift window boundaries even if the target is well
outside its window. Changing a following declaration should leave the
earlier raw mask unchanged when the two are in separate windows.
Count both directions of coverage change on the same target and on
declarations when switching preprocessing. This contrast includes
expansion of predictions onto repeated lines. It does not isolate a
single cause within preprocessing or estimate the effect of deleting
arbitrary log lines.

### Compression changed sensitivity in opposite directions

We completed all 2,304 pairs per model using WebAssembly in Node. For
each version of the preprocessing step, count pairs where changing the
remote declaration changed which characters of the target were covered.
The [paired results](ticket-compression.csv) distinguish the raw model
mask from the mask after resolution. A difference measures sensitivity
to the declaration. Whether it helps depends on what the target means.

| Pipeline and stage       | Uncompressed | Condensed | Changed in both |
| ------------------------ | -----------: | --------: | --------------: |
| Desktop model            |            0 |       164 |               0 |
| Desktop after resolution |          265 |       229 |             143 |
| Demo model               |           31 |       229 |               6 |
| Demo after resolution    |          929 |       978 |             835 |

On desktop, condensing the block brought the two excerpts into one
window. Raw sensitivity increased, yet the final count fell by 36.
That difference hides a larger change in membership. Of the original
265 pairs, 122 stopped reacting to the remote declaration and 86 others
started. Even when the model's target mask was stable, the resolver
could use evidence elsewhere. Equal target masks do not imply identical
scores, types or predictions elsewhere in a document.

With the block intact, changing a later declaration never changed the
earlier raw target mask in either pipeline. All 31 raw demo differences
occurred when the declaration came first and the full token count
changed. This is consistent with shifting windows. The comparison did
not isolate token count from content. Desktop word counts were equal
within every pair.

### Which targets gained or lost coverage?

Here we hold each input fixed and switch **from uncompressed to
condensed**. Each row below has 1,536 inputs. Count inputs that lost
or gained any covered target position after resolution. A row can
contribute to both counts. No declaration mask changed in either app.

| Intended role      | Desktop lost | Desktop gained | Demo lost | Demo gained |
| ------------------ | -----------: | -------------: | --------: | ----------: |
| Dialogue reference |            0 |             15 |        78 |         130 |
| Technical label    |           19 |            156 |       104 |          51 |
| Ambiguous          |           32 |             52 |        16 |           9 |

The desktop gained dialogue coverage at the cost of masking more
technical labels. The demo result depended strongly on order. Among
768 dialogue inputs with the declaration first, 126 gained coverage
and two lost it. With the declaration last, four gained and 76 lost.
Even within the equal-token-count subgroup, the corresponding counts
were 59 gains and no losses versus no gains and 27 losses. We noticed
this contrast after scoring. Repeat it with independently written
dialogue and different repeated blocks before changing preprocessing.
Disabling condensation would also expose previously covered references
on both pipelines. We kept production behavior unchanged.

### Reproducing the compression comparison

Use the [local assets](shipping.md#reproduction). Combine the study
scripts at `c1e71c2` with the original engine. Use a fresh directory
and a distinct [timing ID](timing.md) per run.

```sh
dir=.benchmark/compression-replay
mkdir "$dir"
git archive 17b1fe7 src/core leshy.config.ts | tar -xf - -C "$dir"
git archive c1e71c2 scripts package.json | tar -xf - -C "$dir"
for backend in wasm demo-wasm; do
  LESHY_LOAD=unknown LESHY_RUN="compression-$backend" \
    node --import ./scripts/record-timing.ts "$dir/scripts/studies/ticket-compression.ts" "$backend"
done
```

The [runner](../../scripts/studies/ticket-compression.ts) computes
both arms. We reused the original condensed predictions, checked
batch input and prediction digests and joined the two arms by fixture
ID and exact input. The [uncompressed runner](../../scripts/studies/ticket-windows.ts)
checked token alignment and repeated 48 desktop predictions with an
empty cache. The condensed raw and resolved pair counts matched the
[original study](ticket-scope.csv) for every role on both models.
Compare the three digests on each `all` row. Group totals overlap.
`full` means uncompressed, `compact` means condensed and `both` is the
intersection. The dotted columns compare preprocessing on individual
inputs. The runs shared the machine with other work.

## Follow-up on conversational surnames

After the ticket results, we tried treating declared surnames that are
also everyday words like direct first-name references. This changed 30
of 288 earlier ambiguous technical controls with rules and on the demo,
and 21 on desktop. We rejected that version. Restricting the extension
to speaking, talking and telling left those controls unchanged and
recovered all incomplete matching dialogue cases in the original ticket
fixture. Omitting telling recovered fewer cases. Both versions were
designed with those examples visible.

Before comparing them on additional material, fix a
[reported speech fixture](../../scripts/studies/reported-speech.ts).
It crosses 24 fictional people with 12 personal layouts, 12 software
layouts and six ambiguous ones. Rotate only the declaration and switch
the order of the two lines. Treat every product word as a fictional
component identifier, even if a product with that name exists. Some
phrases are unusual for some names. In ambiguous messages, the recipient
could be a person or a system. Count both readings separately. None of
the new material is blind to the rule author.

Measure marked offsets lost and recovered, complete masks and changes
to technical controls, including spelling changes to already covered
controls. Reject any new damage or new link on the explicit technical
cases. Keep the ambiguous trade-off separate. Report the affected names
and layouts. The repeated cases are correlated.

### The original controls missed the cost of the new rule

We rejected all four versions. The [paired results](reported-speech.csv)
use the engine at `ee883a3` and WebAssembly replay in Node. Each pair
of numbers below shows **additional fully covered personal references**
and **previously untouched software references newly masked**. There
are 576 matching declarations per role. No output changed on the 1,440
rotated cases per backend. No candidate lost marked coverage.

| Rule         | Rules alone | Desktop |      Demo |
| ------------ | ----------: | ------: | --------: |
| Conversation |   288 / 384 | 55 / 70 | 177 / 242 |
| Speaking     |   192 / 256 | 37 / 50 | 109 / 151 |
| Subject      |     128 / 0 |  24 / 0 |    68 / 0 |
| Possessive   |     224 / 0 |  42 / 0 |   136 / 0 |

Conversation covered every matching personal reference in the earlier
ticket study. That study used a button and a service field for its
technical examples. They could not exercise the conversational rule.
Here the same words occur as direct objects in sentences about software.
On desktop, conversation changed the ranges or replacement spelling
at **298** software mentions, including 228 that already had some
coverage. On the demo it changed 384, including 142 that already had
coverage. In both cases the affected inputs spanned 16 names and all
12 software layouts. Spelling changes are not necessarily new links.

After seeing these failures, we restricted the grammatical subject or
required possessive wording. Both versions left the explicit software
layouts unchanged. Each still changed 64 of 288 ambiguous references
on rules and the demo, and 57 on desktop. Among those, 64, 41 and 12
respectively went from uncovered to covered. Those changes help if
the word denotes a person and harm fidelity if it denotes a system.

The zero in the explicit software column depended on the authorship
of the templates. The examples about software used subjects such as
`The worker` or `Both servers` before the speaking verbs. As a further
check after selection, consider the following synthetic input.

```text
full_name="Alma Jenkins"
We talked to Jenkins again over HTTP.
```

Rules alone previously kept the second line intact. Both later trials
changed it to `We talked to Rau again over HTTP.` We reproduced the
same problem with `Petra Docker` and `We talked to Docker after restarting the daemon.`
These are counterexamples, not estimates of prevalence. Adding more
verbs or service names to a list would not settle who is being discussed.

### Recreate the rejected variants

Use the [paired runner](../../scripts/studies/paired.ts) with
`speech-personal`, `speech-technical` and `speech-ambiguous` on
`rules`, `wasm` and `demo-wasm`. Copy the baseline engine to a new
directory for each variant. Keep all existing tests in `loneAt`.
In `addPerson`, immediately before returning for an everyday surname,
call `addAddressed(index.addressed, surname, identity.seed, "last")`
when the seed source is `key-context`. In `loneAt`, just before
`addressedSpan`, require the following extra conditions only for
`addressed.part === "last"`. Match case insensitively at word
boundaries with intervening spaces or tabs.

- **Conversation** accepts `spoke`, `speak`, `talk` or `talked` followed
  by `to` or `with`, or the verb `tell` or `told`, immediately before
  the name. **Speaking** excludes the last two verbs.
- **Subject** requires `I`, `we`, `he`, `she` or `they` followed by
  `spoke` or `talked` and `to` or `with`.
- **Possessive** accepts the subject condition or a preceding `tell`
  or `told` with `about` or `to` and one verb after the name,
  followed by `his`, `her` or `their`. The two accepted continuations
  are exemplified by `about their appointment` and `to bring their passport`.

For the CSV, group the fixture by the role, arm and layout in its ID.
`fullA` and `fullB` count fully covered mentions. `wholeA` and `wholeB`
count completely visible mentions. `hitNew` counts newly touched ones.
Compare the ordered source offsets and fake strings overlapping the
mention for `mentionChanged`. The declaration always counts as sensitive.
The ambiguous arm uses the software reading for the unmarked-unit
counter. Use the same masks for the alternative reading. The first
row per backend and variant has hashes for the complete fixture,
cached predictions and paired result digests. The rules cache is empty.
