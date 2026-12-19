# Does an unrelated field change an earlier decision?

## Protocol fixed before inference

In the [earlier suffix test](observations.md#an-unrelated-name-removed-every-remaining-false-alarm-on-a-service-record),
adding a field changed the length, location of the end of the sequence
and semantic content together. Here the original text stays in place.
Every condition contains a suffix of the same width.

The [fixture](../../scripts/studies/matched-context.ts) has 24 invented
examples per role in 16 layouts. Roles are person, person with an
everyday name, business with legal suffix and technical text. They are
generator assignments. The reader cannot always infer them uniquely.
Each of the 1,536 targets gets 32 suffixes. Change one key among
`name`, `user`, `note`, `text`, and independently change the value among
four unrelated personal names and four UI commands. Some combinations
conflict, such as a UI command under `user`. Keep those separate when
interpreting the effect. All words in the suffix are disjoint from
the target value in that document.

Run the eleven pinned [benchmark adapters](../evaluation/v1/README.md)
one at a time under native Node, using their original calibrated floors.
This study does not change benchmark scores or recalibrate on these inputs.
Check the model files against the archived manifest. Before inference,
[verify](../../scripts/studies/matched-tokens.ts) that each target has
32 distinct token sequences of equal length under each tokenizer.
For GLiNER count the word pieces before the fixed label prompt and special
tokens are added. Stay inside one window. Repeat the first condition
after each block to check for instability on identical input. Report
failed runs instead of falling back to rules.

Compare masks only over the original marked phrase. Count one change
if any source unit changes status, separately for decoded model spans
above the floor and final pipeline replacements. Also count switches
between full coverage and no coverage, changes in whether the entire
target meets its intended mask, and targets with any change. An
identity requires full coverage. A technical label requires no coverage.
This measures replacement positions, not inference of the original
string from context. Ignore type and replacement spelling.

- Compare each unordered pair of keys with the value fixed. Separate
  changes within a key category from changes across categories.
- Compare each unordered pair of values with the key fixed. Separate
  two names, two commands and one of each. Include within-category
  comparisons even if across-category results are larger.
- Compare the first condition with an identical repeat under each
  adapter. Also replay fixed decoded predictions across all suffix
  variants to check whether the resolver alone can change the target.
- For a model span touching a target in the first condition, compare
  the maximum overlapping score with the share of the other 31 masks
  that agree with the first. Rank incorrect target masks first by low
  score or by low agreement. Report the probability of ranking an error
  ahead of a correct prediction, with half credit for ties. Never assign
  a confidence score to a missing prediction. Report this conditional
  analysis separately from all-target changes.

Report by model and role. Also check sensitivity to layout. The
hundreds of pairs per target are repeated measurements, not independently
authored examples. These results cannot estimate real-world prevalence
or identify a particular attention mechanism. Content and token identity
change together. No new rule should be selected using these outputs as
independent validation.

## Exploratory diagnostics

After inspecting initial results, we added [two follow-up checks](../../scripts/studies/matched-diagnostics.ts).
The primary ranking uses the first suffix. Repeat that calculation with
each of the 32 suffixes as the reference. Keep the 31 other distinct
conditions as comparisons. Exclude the repeated baseline. Score the
decoded model and the complete pipeline separately, using the original
model confidence in both rankings. Restrict both to first-hand model
hits under the selected suffix. Also remove the technical class. Every
hit on a technical target fails the raw mask test by definition, which
can affect the pooled ranking. Count one-class rankings as undefined.

When only the pipeline changes the target mask, check for predictions
that cross the suffix boundary. Among cases with no crossing, retain
only those with identical ordered offsets, types and detectors in the
prefix after applying the calibrated floor. Vary only the prefix scores
on the first input with its original suffix predictions. Compare the
resulting sequence of masks with the observed sequence. Conversely, fix
prefix scores to the first set while varying the rest of the input and
predictions. Report whether any masks still differ. The interventions
test the resolver on these particular score substitutions. They cannot
explain why the model emitted those scores.

## Results on equal-length suffixes

All eleven adapters changed some earlier decisions when only the
suffix changed. In each run all 1,536 identical repeats yielded identical
decoded predictions, and replaying the first predictions across different
suffixes never changed the target mask. The model was sensitive to the
suffix and the resolver sometimes changed which differences mattered.

Each row covers the same 1,536 targets. A target counts once if its
mask differed across any of 32 suffixes. The fourth column counts final
masks that included both full and zero replacement. The last column
counts affected layouts out of 16. The [full results](matched-context.csv)
include changes by axis, role and layout.

| Adapter            | Decoded mask varied | Final mask varied | Full and zero | Layouts affected |
| ------------------ | ------------------: | ----------------: | ------------: | ---------------: |
| `gliner-x-small`   |                  97 |               120 |           117 |               13 |
| `pii-small`        |                 349 |               223 |           178 |               14 |
| `nym-small`        |                 219 |               157 |            67 |               13 |
| `nym`              |                 184 |               117 |            32 |               12 |
| `pii-nano`         |                 351 |               239 |           132 |               14 |
| `pii-medium`       |                 284 |               185 |           139 |               14 |
| `pii-large`        |                 232 |               163 |           133 |               14 |
| `baltic`           |                 200 |               109 |            42 |               13 |
| `multilang`        |                 461 |               218 |            28 |               13 |
| `gliner-multi-pii` |                 551 |               387 |           387 |               14 |
| `privacy`          |                 267 |               193 |           193 |               13 |

Ten pipelines had fewer varying targets than their decoded models.
GLiNER X-Small had more. Its final changes involved 100 technical targets
and 20 people with everyday names. Its other 768 targets never changed
final mask. Newmean Small (`pii-small`) changed 47 personal targets,
103 everyday names, 32 businesses and 41 technical targets. A constant
decision can still be wrong.

Changing categories was unnecessary. With the key held fixed, exchanging
two names changed the final GLiNER X-Small mask in 390 of 36,864 pair
comparisons. Exchanging two commands changed it in 888 of 36,864.
Changing only `note` to `text` changed it in 135 of 12,288. These
are correlated comparisons within 1,536 targets. For example, the
390 name changes came from just 55 targets.

### Stable model masks can hide unstable scores

On GLiNER X-Small, 29 targets varied at both stages, 68 varied only
before resolution and 91 varied only after it. The difference between
97 and 120 conceals changes in opposite directions. A mask records
only the covered positions. The resolver also receives labels,
boundaries and scores.

In 50 of the 91 final-only cases, every ordered prefix span retained
its boundaries, type and detector across all conditions. No span crossed
the suffix boundary. Substituting only the prefix scores reproduced
every observed mask sequence in those 50 cases. Conversely, fixing the
prefix scores to the first condition removed variation in all 50.
Of these targets, 46 were technical and four were everyday names.
The remaining 41 final-only cases changed some aspect of span geometry
or labeling. The [intervention counts](matched-score-effects.csv)
show the same restricted test on each adapter. Only 13 of the 139
final-only cases on `gliner-multi-pii` met the geometry condition.
All 13 reproduced the sequence from scores alone.

For example, target `1/3/nested` is the technical label in
`{"detail":{"source":"Browse Catalog"},"result":"ok"}`. Appending
`name="Alex Park"` on the next line yielded an organization score
of 0.696715. Replacing only the value with `Edit Form` yielded
0.498813. Both predictions covered exactly the same phrase and
cleared the benchmark floor of 0.25. Only the former cleared Leshy's
0.50 threshold for an isolated organization and replaced the label.
This example was selected after measurement.

### Error ranking depends on which predictions are eligible

For the first suffix, the table reports decoded hits touching the
target, how many of **all** incorrect target masks those hits include,
and the two conditional rankings. Both rankings use the same hits.
Higher AUC means more often ranking an incorrect mask ahead of a
correct one. A perfect ranking among hits can still miss every
entirely unrecognized identity.

| Adapter            | Hits / 1,536 | Errors ranked / all errors | Confidence AUC | Agreement AUC |
| ------------------ | -----------: | -------------------------: | -------------: | ------------: |
| `gliner-x-small`   |        1,502 |                  352 / 353 |          0.907 |         0.586 |
| `pii-small`        |        1,021 |                  143 / 350 |          0.905 |         0.895 |
| `nym-small`        |        1,160 |                   93 / 131 |          0.809 |         0.901 |
| `nym`              |        1,174 |                   87 / 101 |          0.879 |         0.996 |
| `pii-nano`         |        1,092 |                  179 / 339 |          0.855 |         0.823 |
| `pii-medium`       |          999 |                   78 / 276 |          0.878 |         0.880 |
| `pii-large`        |          990 |                   52 / 242 |          0.861 |         0.852 |
| `baltic`           |        1,046 |                  284 / 533 |          0.873 |         0.688 |
| `multilang`        |          615 |                  306 / 847 |          0.394 |         0.751 |
| `gliner-multi-pii` |        1,376 |                  269 / 314 |          0.681 |         0.789 |
| `privacy`          |          711 |                    2 / 445 |          0.924 |         0.942 |

The `privacy` adapter illustrates the selection effect. The two AUCs
describe just two of its 445 errors. Its 443 remaining errors had
no hit, so neither ranking could prioritize them. Do not rank models
by these AUCs. They also depend on how often each adapter predicts
something on a technical target, which counts as a raw error by design.

The [32 choices of reference suffix](matched-anchors.csv) give a
sensitivity check. Agreement ranked errors better than confidence on
the raw masks for all 32 choices with Nym Base and 29 with Nym Small.
It ranked worse for all 32 on GLiNER X-Small. With technical targets
removed, agreement won on all 32 raw comparisons for Newmean Small
but only ten of the 32 final comparisons. For GLiNER X-Small the
identity-only raw ranking had just one to three errors in 29 conditions
and was undefined in the other three. A blank AUC means the eligible
set lacked either errors or correct predictions.

The 32 choices reuse the same data. The diagnostic is also expensive.
It takes 31 additional prediction sequences per target and knows the
target region in advance. It does not show that the application could
automatically find missed identities or flag them at an acceptable cost.

## Reproduction

Use the [local assets](shipping.md#reproduction) and pinned Node
version. We ran the eleven adapters sequentially, cached synthetic
predictions, and checked that a second pass for diagnostics reproduced
the corpus, prediction and decision digests. The following command
combines both analyses with the original engine. Substitute each
adapter ID from the table and use a distinct run ID per invocation.

```sh
root=.benchmark/matched-context
mkdir -p "$root"
git archive c66c238 src/core scripts leshy.config.ts | tar -xf - -C "$root"
git archive f2f2b77 scripts/studies/matched-study.ts scripts/studies/matched-metrics.ts scripts/studies/matched-diagnostics.ts | tar -xf - -C "$root"
shasum -a 256 -c docs/evaluation/v1/models.sha256
LESHY_LOAD=unknown LESHY_RUN=matched-nym-small \
  node --import ./scripts/record-timing.ts "$root/scripts/studies/matched-diagnostics.ts" nym-small
```

The main CSV has one row per model, group and stage. The first
`all` row for each adapter carries its digests. `fixed` uses each
target's first predictions for every suffix. `opposite` counts
full-to-empty or empty-to-full pairs. `initialErrors` counts errors
on the first suffix before restricting by hits. The score intervention
table reports targets, and the anchor table uses zero-based indices
into [the suffix list](../../scripts/studies/matched-context.ts).
The [runtime comparison](context-runtime.md) uses the shipping
configurations and a different question.
