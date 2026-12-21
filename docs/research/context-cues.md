# Does an extra line reading ignore a relevant cue?

Freeze the [paired cases](../../scripts/studies/context-cues.ts) before
running any worker. Keep the same four workers as the [context study](context-freeze.md).
Do not use the outcomes for choosing thresholds.

A synthetic application records either a person or a named preset,
or a company or a named palette. The same words can name either.
Each pair changes only the declared record type, keeping the value,
sentence and UTF-16 offsets fixed. Compare six frames for each of
24 values in plain text and terminal color. Give the type on the same
line, immediately above, immediately below or eight log lines earlier.
Every presentation includes all eight log lines. The values deliberately
resemble labels. They test an assumption about the input, without
estimating real traffic or the user's preferred policy for ambiguous names.

Count a success only if the positive is fully covered and the matching
negative stays untouched. Also report success with no extra visible
damage to the positive. Record separate counts of changes to the
technical value itself and to unrelated text. Exclude invalid pairs
and report their counts. Compare both directions of success changes
from Nym trial 147 to the additional readings. Count unique values
and value by frame combinations affected. For each newly recovered
whole miss, check whether the other side was already changed, became
changed or stayed clean. Compare GLiNER X-Small on the same pairs.
Group positions separately. Only the inline condition lets the
additional line reading see the type. The full model always sees
the type. Changing lines also changes punctuation, tokenization or
order, so this is a behavioral comparison.

## Results

All four Electron workers returned valid results on all 1,152 pairs.
The [paired counts](context-cues.csv) use the frozen protocol from
`8c326f4`. A whole miss leaves the identity exposed. A pair succeeds
when its positive has neither a whole nor a partial miss and the
control stays clean. A strict success also leaves unmarked visible
text in the positive alone.

| Worker                                | Whole | Partial | Changed controls | Successful pairs | Strict successes |
| ------------------------------------- | ----: | ------: | ---------------: | ---------------: | ---------------: |
| GLiNER X-Small                        |   576 |      13 |              628 |                6 |                5 |
| Nym Small trial 147                   |   533 |      95 |              457 |              119 |              119 |
| Plus person reading                   |   483 |      50 |              502 |              134 |              134 |
| Plus person and organization readings |   451 |      50 |              502 |              166 |              166 |

Changing only the placement of the record type gives a different
picture of the extra readings. Each row has 288 pairs.

| Type location       | Trial 147 successes | Both readings | Whole misses recovered | Matching controls newly changed |
| ------------------- | ------------------: | ------------: | ---------------------: | ------------------------------: |
| Same line           |                  61 |           108 |                     52 |                               5 |
| Immediately above   |                  35 |            35 |                      7 |                               7 |
| Immediately below   |                   5 |             5 |                     12 |                              12 |
| Eight lines earlier |                  18 |            18 |                     11 |                              11 |

Every one of the 30 additional whole recoveries outside the inline
condition came with a new alarm on the corresponding control.
The sentence seen in isolation is identical for both sides. The
full-document predictions can still affect which local proposals
are accepted. On the same line, the extra readings won 48 pairs and
lost one. Of the 52 whole recoveries, 44 matching controls stayed
clean, five became alarms and three were already alarms. The
organization addition alone won 32 pairs across ten values and
31 value and frame combinations. Of those wins, 31 involved color.

On plain text GLiNER left 11 of 576 positives wholly exposed but
changed 559 controls. With color it left 565 of 576 positives wholly
exposed and changed 69 controls, of which only 16 touched the label.
Nym trial 147 had 137 and 396 whole misses respectively. Six of
GLiNER's pairs changed from failures under Nym to successes. All six
involved the same value. The low success rates concern difficult
homonyms. Choosing to redact a possible person on both sides can
be reasonable when the type declaration is untrusted. These counts
do not establish the correct product policy.

Use the [context worker recipe](context-results.md#reproduction)
with suite `cues` and models `nym-cache`, `nym-line`, `nym-context`
and `gliner`. Save each pass as `$dir/cues-$model.json`. Run the
following in a shell with brace expansion. The first file supplies
the reference for the subsequent files in each call.

```sh
node scripts/studies/context-cue-report.ts "$dir/cues-nym-cache.json" \
  "$dir/cues-"{nym-cache,nym-line,nym-context,gliner}.json
node scripts/studies/context-cue-report.ts "$dir/cues-nym-line.json" "$dir/cues-nym-context.json"
```
