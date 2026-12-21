# Does one adjacent line help?

After the [cue comparison](context-cues.md), freeze a single
intervention. For the existing person and organization strategy,
replace each isolated line with that line and at most one neighboring
line on each side. Skip adjacent lines that are empty or longer than 384 UTF-16 units.
Keep the eight-target limit. Use a neighbor only as evidence. Forward
only proposals contained in the target. All cutoffs, projection,
model settings, proposal checks and the full-document reading stay
fixed. Use the same engine for each comparison. Measure individual
outputs and coverage, without comparing speed.

The original cue panel is exploratory. The [follow-up](../../scripts/studies/context-cues.ts)
changes all 24 names, all six frames and both type substitutions.
Use the same four locations and two renderings. Each cue pair now
contrasts an employee and a template or a supplier and a workflow.
Every type value has eight UTF-16 units. The author knew the original
panel. Treat this as a test of the intervention on new wording within
that design.

Compare trial 147, the frozen two supplementary readings and the
neighboring-line version in Electron. The primary comparison is
neighboring lines versus single lines on the follow-up. Count joint
successes in both directions when the cue is immediately above or
below, separate from inline and distant controls. Report strict
successes as well as newly exposed identities and technical alarms.
Check the earlier pilot, transfer and both opened independent panels
as regressions. Reject adoption if there is any new whole miss,
lost marked position, alarm, additional visible damage, new invalid
result or unexplained mapping change. Avoid changing thresholds after
the run.

## Exploratory review signal

After seeing the follow-up cue results, check the [review signal](../../scripts/studies/context-review.ts)
without further inference. Take trial 147 as the result being reviewed.
Compare the source positions of all its replacements with those from
the isolated and neighboring-line supplements. Use four policies for
flagging previously uncovered positions. Take the line reading, take
the neighboring reading, take either, or require both to add coverage
at the same position. Ignore recognized terminal commands. Count one
flag per contiguous run of letters and digits that contains any such
position. Use only jointly valid documents. No annotations are used
to select a flag.

For each policy, count flagged documents and words, flagged controls
and words entirely outside the marks. Count trial 147 whole misses
anywhere in flagged documents, those with at least one newly covered
letter or digit, and those with every letter and digit newly covered.
The full criterion includes conjunctions as well as identifying words.
Compare the document count with the expected number of whole misses
under uniform sampling without replacement at the same document budget.
A document can contain several misses. This baseline does not charge
for words or tell us how well a reviewer would do. These counts describe
the frozen workers. They do not simulate a combined export or change
what Leshy requires for review.

## The extra lines changed which examples failed

Reject the change for automatic redaction. On the follow-up, giving
the local model the lines immediately before and after the target
recovered 26 whole misses but introduced five. It newly changed 32
controls and cleared none. It lost 59 marked UTF-16 units and gained 343. The net increase of one successful pair hid 12 wins and 11 losses.
The [full breakdown](context-nearby-cues.csv) includes role, position
and style. All strict success counts equaled the corresponding
ordinary counts in this comparison.

| Type location       | Isolated line successes | With neighbors | Won | Lost |
| ------------------- | ----------------------: | -------------: | --: | ---: |
| Immediately above   |                       8 |             15 |   8 |    1 |
| Immediately below   |                       3 |              5 |   2 |    0 |
| Same line           |                      15 |              8 |   2 |    9 |
| Eight lines earlier |                       2 |              1 |   0 |    1 |

In the primary comparison the adjacent conditions together went
from 11 to 20 successes in 576 pairs. Of seven whole recoveries with
the cue above, all seven matching controls stayed clean. Of seven
with the cue below, only one matching control stayed clean. The
layout below includes a preceding filler line. The one above places
the target at the end of the document. These cases do not isolate
reading direction from filler or target position.

On the original cue panel, the same change won 60 pairs and lost 15. On the follow-up, four distinct values contributed wins and six
contributed losses. It is unsafe to extrapolate from the original
panel to all technical terminology. The two sets differ in values,
sentence layouts and wording of the type declaration.

On the two prior incident panels, no new control alarms appeared.
The neighboring reading introduced two and recovered 28 whole misses
on December 20. It introduced 32 and recovered 43 on December 21.
For each panel exactly 62 output records changed. The 11 fewer whole
misses on the second panel included 512 marked units of lost coverage.

The [six-panel audit](context-nearby-audit.csv) also shows a reversal
on the matched context tests. Adding adjacent lines recovered two
whole misses and introduced 49 on pilot. It recovered 48 and introduced
31 on transfer, with four new control alarms. Every panel lost some
marked positions. No previously valid result became invalid and no
retained range changed its pseudonym at either salt in the checked
outputs. A lost or resegmented range can still change the mapping
of the identity it belonged to.

## When the two readings agree

The [word-level review audit](context-review.csv) starts from
Nym Small trial 147. Taking the union of both signals located 52 of 670 whole misses
on the December 20 panel and 134 of 442 on December 21. No control
was flagged on either. Requiring overlap of both readings lowered
those counts to 22 and 59. In each case the number of unflagged
misses remained substantial.

| Panel               | Documents flagged by either | Flagged controls | Whole misses in those documents | Whole misses at flagged positions | Expected in random documents |
| ------------------- | --------------------------: | ---------------: | ------------------------------: | --------------------------------: | ---------------------------: |
| December 20         |                          79 |                0 |                              89 |                                52 |                        30.63 |
| December 21         |                         106 |                0 |                             171 |                               134 |                        27.11 |
| Original cue pairs  |                         339 |              126 |                             152 |                               152 |                        78.42 |
| Follow-up cue pairs |                         171 |               93 |                              40 |                                40 |                        25.09 |

On the follow-up cue panel, requiring both signals flagged 56
documents, including 29 controls, and found nine whole misses.
The expectation for 56 random documents was 8.22 whole misses.
The two readings share weights, input and downstream logic. Agreement
offers little assurance when both receive the same misleading
evidence. The absence of clean flags on the older panels gives a
poor estimate of review cost on this challenge.

## Reproduction

Use the [desktop worker recipe](context-results.md#reproduction)
at `0062bbf` for all three variants. This fixes the original engine
before the linked name change. The study worker SHA-256 is
`7390cdde57f819eac35b3dcaf2ec0c4739ad1140362f0392891952215bf5e6de`.
Use `cues-next`, `cues`, `independent`, `sealed`, `context-pilot` and
`context-transfer`. Save `nym-cache`, `nym-context` and `nym-nearby`
passes as `$prefix-$model.json`. The two earlier policies reuse their
existing passes except for the new cue panel. All runs used shared
load. Rerun timings separately before drawing a latency conclusion.

Use the reporting scripts from `28904d3` with that same original engine.
For the local audit, copy the updated `context-audit.ts` from that
revision into the original study source directory before running it.
It verifies the default-salt results on changed documents and compares
the safety of mappings again with a second salt. For the cue files
prepend the suite name to each row before combining the two panels.

```sh
node scripts/studies/context-cue-report.ts "$prefix-nym-context.json" \
  "$prefix-"{nym-cache,nym-context,nym-nearby}.json
node scripts/studies/context-audit.ts "$prefix-"{nym-context,nym-nearby}.json
node scripts/studies/context-review.ts "$prefix-"{nym-cache,nym-context,nym-nearby}.json
```

Use the first command only for the two cue panels. The original cue
file omits the redundant trial 147 comparison already available in
the [earlier results](context-cues.csv). The audit and review scripts
also accept multiple groups of files in the same order.

## Exploratory check with the clean desktop build

After the Nym comparisons, we ran the [shipping GLiNER worker](context-cues-release.csv)
on the follow-up cue panel. All 1,152 pairs were valid. GLiNER
never both covered the identity and left the control untouched. On plain text it had
zero whole misses and four partial misses in 576 positives, but
changed the technical value in every paired control. With color it
missed 568 of 576 positives completely and eight partially. It changed
121 controls, including 14 changes to the technical value itself.
The same joint measure gave Nym trial 147 only 21 successes overall.
This counterexample shows why high recall on one rendering can coexist
with a failure to distinguish the two declared meanings. The panel
deliberately uses identical words in both roles.

Use the clean desktop build at `e4bfd5d` with `gliner` and `cues-next`.
Run `context-cue-report.ts` with the earlier `nym-cache` pass followed
by this GLiNER pass. The two builds differ in handling complete styled
name repeats. Each input has only one instance of its target. The
clean build contained only GLiNER weights, passed the Electron smoke
test and used the same detection worker bytes as the revised ownership
study. This check was added after the primary comparison.
