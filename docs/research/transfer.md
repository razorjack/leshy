# Do the redaction changes transfer to new messages?

On December 18, 2026, we compared the starting engine (`86b61df`) with
the frozen candidate (`3f3e7aa`). Both shipping pipelines exposed fewer
people and companies on the new examples. Both also changed **more**
technical controls. The latter result runs in the opposite direction
from the [main validation set](shipping.md).

## Paired results

Counts below use documents with valid outputs on both revisions. A whole
miss is a marked occurrence with all identifying characters still visible.
An unsafe document has at least one identifying character left in a marked
value. A mixed document has one marked value and one technical control.
We counted a control as touched even if only part of it was replaced.

| Backend and event              | Eligible | Before | After | Newly affected | No longer affected |
| ------------------------------ | -------: | -----: | ----: | -------------: | -----------------: |
| Desktop whole miss             |    9,212 |  1,204 |   530 |              0 |                674 |
| Desktop unsafe document        |    6,909 |  1,349 |   805 |              0 |                544 |
| Desktop clean document changed |    2,304 |  1,637 | 1,800 |            192 |                 29 |
| Desktop mixed control touched  |    4,606 |  2,517 | 2,741 |            318 |                 94 |
| Demo whole miss                |    9,216 |  3,973 | 3,051 |              0 |                922 |
| Demo unsafe document           |    6,912 |  3,705 | 3,020 |              0 |                685 |
| Demo clean document changed    |    2,304 |    824 | 1,032 |            234 |                 26 |
| Demo mixed control touched     |    4,608 |    883 | 1,146 |            301 |                 38 |

The initial desktop run stopped on an integrity failure. Before scoring
the candidate we changed the runner to count invalid outputs separately
and exclude them symmetrically from paired coverage. We reran the original
engine on the unchanged corpus. Three nested desktop records failed at
baseline and none failed on the candidate. They contained four marked
occurrences. Neither demo nor rules had any failures. The
[paired counts](transfer-pairs.csv) include these events and rules alone.
[Per-layout counts](transfer.csv) use all scorable rows of each revision,
so their denominators can differ. The final desktop run had 2,743 touched
controls in mixed documents before the paired exclusion.

Paired events use stable document IDs and mark indices. A zero in the
newly affected column for whole misses does not rule out more visible
characters in a previously partial miss. These are counts of source
coverage and editing damage. They do not measure reidentification risk
or the proportion of users affected.

## Where the difference came from

One stack-trace layout contained actual arguments in a call printed
under an exception. It accounted for 495 of the 674 recovered desktop
occurrences (73%) and 475 of the 922 demo recoveries (52%). The older
engine could ignore a whole call as program text. The new one preserves
the callable and inspects its arguments.

Removing this layout from both versions leaves 630 versus 451 whole
misses on desktop and 3,399 versus 2,952 in the demo. The reduction in
clean fidelity also remains. The other 15 layouts had 74 additional
changed clean documents on desktop and 140 in the demo, net. The stack
layout alone went from zero to 89 and 68 changed controls respectively
out of 144. An example in the same format is
`at routing.merge("Batch Completion", "Deploy Watcher")`.

The high alarm rate merits attention. The controls deliberately put
human-readable technical roles in positions that can also hold names.
On desktop, 142 of the 144 clean directory messages already changed at
baseline. That rose by zero, but excess outside marked values increased
by 1,385 UTF-16 units across all directory messages. A per-document
alarm alone cannot distinguish replacing one control from replacing both.

## Design and limits

We fixed the [generator](../../scripts/studies/transfer.ts) in `4311574`
and the [comparison procedure](../../scripts/studies/transfer-score.ts)
in `fa48aec`. The generator combines 16 layouts, 48 synthetic sets of
values, three spelling styles and four combinations of sensitive and
technical values. The companion rotates by layout. Each quartet contains
both sensitive values, each value separately and neither value.
The spellings are original, lowercase and decomposed with doubled spaces.
The third condition combines two changes.

We checked for duplicate documents and exact input overlap with the
development, validation, context, neighbor and encoding sets. Layouts
are related to the problems we had already studied. Repeated names,
shared templates and the choice of difficult controls make this a
targeted transfer check. It is not a representative sample of debug
logs. The generator was visible during development. We reserved the
scores for comparison after freezing the candidate and made no selection
from these results. The campaign's protected final set remains separate.

## Reproduction

Follow the [shipping setup](shipping.md) for Node, assets and the timing
recorder. Inference ran afresh on both revisions. The aggregate prediction
digests matched across revisions for each backend. The scorer scrubs
twice per prediction set to check determinism and records only digests
and metrics. Keep the staging directories under the ignored benchmark
directory. The reference output includes hashes of affected identifiers
for the paired comparison.

```sh
for rev in 86b61df 3f3e7aa; do
  dir=".benchmark/transfer-$rev"
  mkdir -p "$dir"
  git archive "$rev" src/core leshy.config.ts | tar -xf - -C "$dir"
  git archive fa48aec scripts tests/fixtures | tar -xf - -C "$dir"
  for model in desktop demo rules; do
    set --
    if [ "$rev" = 3f3e7aa ]; then set -- ".benchmark/transfer-86b61df/$model.json"; fi
    LESHY_RUN="transfer-$rev-$model" LESHY_LOAD=unknown node --import ./scripts/record-timing.ts "$dir/scripts/studies/transfer-score.ts" "$model" "$@" > "$dir/$model.json"
  done
done
```
