# A technical prediction can protect a name on another line

A caption can have two jobs in Leshy. The engine can replace it locally,
and it can use it to find a reference elsewhere. When a caption and
a name shared text, deleting a prediction on the caption sometimes
exposed the name. **Keeping the evidence until repeat discovery and
restoring the caption immediately before generation preserved the
original marked line in every loss case we tested.** This intervention
uses the correct technical boundary from the fixture. The app does
not have that information.

We found no such losses in the [public benchmark cases](deletions-public.csv).
The difference between these results is important. One experiment
tests whether the effect can occur. The other gives a small number
of opportunities to observe it outside a purpose-built test.

## Constructed cases

The [generator](../../../scripts/studies/remote-cases.ts) uses 24 technical
phrases in five settings, four name contexts, four spelling relations,
two orders and two gaps, yielding 7,680 inputs. For example, a button
can say `Max Power` and a handoff can refer to `MaxPower`. A separate
condition rotates the technical phrase away from the person's name.
The person and technical roles are author assignments. Many names are
implausible. Layouts and words repeat across observations.

The [plan](../budget-protocol.md) specifies desktop GLiNER X-Small.
We extended it to demo Newmean Small and experimental Nym Small.
These are three streams through the same resolver. The first two
exactly reproduced the [earlier](../remote-deletions.csv) corpus,
proposal, output and loss-case hashes. All use WebAssembly on this
Mac. The Nym intervention precedes its desktop policy, so that policy
can also change the result of a deletion.

| Adapter                            | Eligible documents | Single deletions | Some name coverage at baseline | Deletions losing coverage | Distinct affected documents | Rotated losses |
| ---------------------------------- | -----------------: | ---------------: | -----------------------------: | ------------------------: | --------------------------: | -------------: |
| [GLiNER](deletions-collisions.csv) |              7,167 |            7,612 |                          5,818 |                       656 |                         656 |      0 / 1,927 |
| [Newmean](deletions-demo.csv)      |              2,409 |            2,536 |                          1,179 |                       794 |                         771 |        0 / 628 |
| [Nym](deletions-nym.csv)           |              1,227 |            1,268 |                            655 |                       123 |                         121 |        0 / 416 |

Each trial deletes one decoded prediction wholly inside the technical
region, keeping every other prediction and its order fixed. We exclude
a document if a prediction crosses that region's edge (33 on GLiNER,
zero on the others). Loss means any previously covered UTF-16 position
in the annotated name becomes uncovered. All losses were on a different
line. The denominators differ because the adapters proposed different
technical edits. They do not measure relative model safety.

## Separating local replacement from repeat discovery

For each deletion we also replayed the **original** proposals in four
conditions. We either supplied the usual settled spans to
`findRepeats` or withheld just the settled spans overlapping the
selected prediction. Independently, we kept the final replacements
or removed those inside the technical region before generating output.
No final or intervened span crossed the technical boundary in these
tests. We checked the entire original technical region, including
both lines of a CSV control, and the actual generated line containing
the name. The unmodified arm reproduced the uninstrumented hashes.
Restoration reproduced every baseline.

| Conditions on the deletion losses         | Technical text intact | Original marked line preserved | Lost coverage |
| ----------------------------------------- | --------------------- | ------------------------------ | ------------- |
| Supply evidence, normal output            | None                  | All                            | None          |
| Supply evidence, restore technical text   | All                   | All                            | None          |
| Withhold evidence, normal output          | None                  | None                           | All           |
| Withhold evidence, restore technical text | All                   | None                           | All           |

The same pattern holds for [GLiNER](collisions-factorial.csv),
[Newmean](demo-factorial.csv) and [Nym](nym-factorial.csv). Withholding
evidence gave the exact mask of deletion in 656/656, 774/794 and
123/123 loss trials. On the other 20 Newmean trials both actions
lost coverage, but on different sets of positions. Repeat discovery
explains a loss without explaining every changed position.

### Reinserting evidence after deletion

In a follow-up we deleted the proposal, then reinserted just the
original overlapping settled spans at the input to repeat discovery.
This restored the entire marked line in all 656 [GLiNER](collisions-rescue.csv),
794 [Newmean](demo-rescue.csv) and 123 [Nym](nym-rescue.csv) loss trials.
It also made every technical region differ from the original input.
Deletion alone had left 649, 722 and 84 of those regions intact.
An evidence source can match its own occurrence. Merely putting the
evidence back does not preserve the technical text.

Withholding evidence caused additional losses where deleting the model
proposal had caused none. Of 372 such GLiNER trials, 366 still had
the same overlapping structural evidence after deletion. The other
six changed settled spans elsewhere too. Corresponding counts were
114 of 123 for Newmean and six of six for Nym. Here “same” compares
ordered ranges, source, type and detector. A model prediction at an
offset need not be the evidence that survived overlap resolution.

## Public incidents and joint deletions

The [extension](../technical-deletion-protocol.md) at `58751ee`
specified the Edition 2 check before scoring deletions. We reused
the [application captures](../budgets/README.md#transfer-to-the-public-benchmark)
from the earlier budget analysis. We considered only technical marks
on positive inputs and excluded regions crossed by a proposal.
Each view has 152 technical marks across 96 incidents. Here the
sensitive positions are the letters and numbers of 139 unambiguous
mentions. Repeated views do not provide additional independent incidents.

| Pipeline       | Distinct incidents eligible across five views | Single deletions | Some prior coverage | Technical positions reduced in trial | Losses |
| -------------- | --------------------------------------------: | ---------------: | ------------------: | -----------------------------------: | -----: |
| GLiNER         |                                            65 |              192 |                 186 |                                   93 |      0 |
| Aligned GLiNER |                                            65 |              238 |                 236 |                                  127 |      0 |
| Nym            |                                             2 |                3 |                   3 |                                    3 |      0 |

Nym had almost no opportunities. On individually highlighted inputs,
83 of 152 technical regions crossed a proposal boundary with aligned
GLiNER. These cases are outside this result. The earlier
[broad screen](../remote-screen.csv) also reported zero losses in
20,835 desktop and 6,362 demo deletions.

Could two predictions substitute for each other? In the constructed
suite we deleted every pair inside a technical region. GLiNER had
452 pairs (340 at risk), Newmean 128 (50) and Nym 41 (27). Respectively
14, 38 and 11 pairs lost coverage. Every lost position was already
lost under at least one of the single deletions. The public panel
offered only three pairs for each GLiNER lookup and none for Nym.
We found no example that required both deletions. These tests say
little about larger sets or predictions in different regions.

## Reproduction

Use Node 24.18.0, local verified weights, ONNX Runtime 1.27.0 and
macOS arm64. GLiNER and demo use one WebAssembly thread on the
constructed inputs. Nym and the public application captures use six.
These accuracy runs shared the machine with other work. The
[instrument](../../../scripts/studies/repeat-intervention.ts) changes
two calls in memory in an isolated process and checks both call sites.
It never edits application code. The scripts use new output paths.

```sh
dir=$(mktemp -d .benchmark/repeats.XXXXXX)
for suite in collisions demo nym; do
  node scripts/studies/budget-capture.ts "$suite" "$dir/$suite.json"
  for mode in reference factorial rescue; do
    node scripts/studies/repeat-factorial.ts "$dir/$suite.json" "$mode" "$dir/$suite-$mode.json" > "$dir/$suite-$mode.csv"
    cmp "$dir/$suite-reference.json" "$dir/$suite-$mode.json"
  done
  node scripts/studies/technical-deletion.ts "$dir/$suite.json" "$suite" "$dir"
done
node scripts/studies/budget-application.ts "$dir/application.json" capture
node scripts/studies/technical-deletion.ts "$dir/application.json" public "$dir"
npm run test -- tests/repeat-factorial.test.ts
```

Compare the generated CSVs and reference JSON files with this directory.
The empty reference CSV can be ignored. The checks reconcile the
unmodified execution with both intervention scripts.

The [independent follow-up](../transfer/corrections.md) tested two
selectors without annotations against genuine references in the same
positions. It also compared deleting predictions with Keep and checked
the consistency of surviving pseudonyms under local corrections.
