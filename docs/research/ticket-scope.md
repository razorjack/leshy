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
