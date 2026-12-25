# The same directory can give different answers

[Plan](../demo-plan.md) · [Paired counts](pipelines.csv) ·
[Output comparisons](release-pairs.csv) · [Change of reader](readers.md) ·
[Change of directory](rotation.md) · [Unrelated replies](outsiders.md)

Every one of 17,408 public releases was identical on Desktop and the
local demo. Of the 81,920 private releases, 47,992 differed. Even when
both workers covered the operator, they often chose different boundaries
or kinds of replacement. The recipient could have an easier time
following the demo and still have more names exposed in plain text.

These are two Leshy 0.9.2 builds with a shared generator. Desktop
used GLiNER X-Small in Electron 44.12.2. The demo used Newmean Small
in headless Chromium 153.0.8010.12. We intercepted browser requests
and served the local build only. Both workers processed the same
15,552 [ticket requests](worker.json) and 99,328 [transfer requests](transfer-batches.json)
each without fallback. We cleared the cache before each ticket
request. The transfer runner cleared it between distinct inputs and
reused it only across salts on identical text. The web session normally
resets. Matching salts across releases simulates a deliberate choice
of scope. We changed several things together, including runtime,
adapter and model. This comparison cannot isolate any one of them.

## Two-action tickets

These [ticket results](summary.csv) use the original template reader,
full names and salt 0. Each pipeline's own column requires coverage
of all the names needed for the question. The last three columns use
the same trials on both pipelines. A known actor comes with a labeled
release. In the last row that release is the follow-up itself.

| Question with shared salt                    | Desktop, own | Demo, own | Common trials | Desktop right | Demo right |
| -------------------------------------------- | -----------: | --------: | ------------: | ------------: | ---------: |
| Link public roster to failure                |      158/273 |   191/246 |           241 |           139 |        187 |
| Attribute the follow-up to an action         |      313/510 |   355/418 |           407 |           251 |        346 |
| Link public follow-up to failure, same actor |      166/258 |   198/234 |           228 |           147 |        193 |

Switching from Desktop to demo on the common roster trials lost 26
matches and gained 74. Neither linked any of the 241 unrelated cards.
Changing only the roster salt removed every covered roster match and
left both follow-up tasks unchanged by design. Changing the follow-up
salt as well removed those remaining links and correct attributions.
A [different reader](readers.md) reversed the action ranking on the
same 407 cases.

When the failure and follow-up used distinct operators' final words
as the two possible references, 136 trials had all four slots covered
and readable on both pipelines. The two references belonged to the
same person in 69. Desktop linked 47 and the demo 25. Neither linked
a different person on these 67 controls. Neither attributed a single
action in the 136 trials. Matching two short references and identifying
which full name they refer to are different tasks.

## Five ways to write the same record

We reused the [1,024-actor design](../transfer.md). Each actor has
five private formats. Each public directory has 32 actors and three
presentations. Every public value received an exact person edit.
Comparing the final strings and separately comparing the ordered
source ranges, types and detector IDs gave the same agreement flags.
The private releases differed 19,384 times for full names and 28,608
times for final words across eight salts. Repeated formats and salts
are sensitivity checks.

The first table counts private releases on salt 0. Exact means a
person edit whose source boundaries match the entire value. Other
coverage includes all other ways of covering every marked letter and
digit. Each row represents 5,120 queries.

| Name       | Pipeline | Exact | Other coverage | Partial | No coverage |
| ---------- | -------- | ----: | -------------: | ------: | ----------: |
| Full       | Desktop  | 3,248 |          1,869 |       3 |           0 |
| Full       | Demo     | 4,560 |            162 |     103 |         295 |
| Final word | Desktop  | 2,052 |          3,041 |       0 |          27 |
| Final word | Demo     | 3,704 |              0 |     116 |       1,300 |

For the next table require complete coverage by both workers. Read
individually released cards and search each private output for a
unique matching actor. When absent, the reader gets the next group
cyclically. Count any change of selected actor, including abstentions.

| Name       | Actor   | Queries | Desktop right | Demo right | Desktop wrong | Demo wrong | Changed choice |
| ---------- | ------- | ------: | ------------: | ---------: | ------------: | ---------: | -------------: |
| Full       | Present |   4,719 |         2,770 |      3,595 |             0 |          0 |            967 |
| Full       | Absent  |   4,719 |             0 |          0 |             0 |          0 |              0 |
| Final word | Present |   3,702 |         1,531 |      3,654 |             7 |          0 |          2,123 |
| Final word | Absent  |   3,702 |             0 |          0 |            35 |         53 |             26 |

The zero in the full-name absent row depends on the salt and the
directory. [Changing either](rotation.md) gave wrong answers too.
Across eight salts, when both workers used exact person edits, every
decision agreed across pipelines for all three presentations of the
actor's directory and the next directory. That comparison covers 23,720 full-name
and 12,416 short-form queries before varying the reader's directory.
Agreement can include a shared mistake.

Expanding the separate-card search to **all 31 absent directories**
on those 12,416 short queries gave 5,245 wrong choices on Desktop and
5,241 on the demo. All four extra Desktop choices survived a search
of the context alone. Exact edits on the operator leave room for
different evidence elsewhere in the output. See the [rotation data](rotations.csv).

Joining the cards gave the demo both new right and new wrong answers
on all eight salts, as it did [on Desktop](../transfer.md). On its own
3,704 covered short forms with the actor present, the demo gained 22
right and 26 wrong from abstentions on salt 0. Three previous choices
also changed. JSON and Node inspect each contributed seven new right
and seven new wrong, reusing the same actors. No full-name decision
changed with grouping.

## Reading an encoded form

On 1,013 common covered full-name forms the raw reader found zero
matches on either pipeline. It expected a space where the form used
a plus sign. Parsing also restricted the search to one field, so the
comparison changes two things. Reading the operator with `URLSearchParams` gave 278
right on Desktop and 962 on the demo. Twelve were unique to Desktop
and 696 to the demo. All 266 forms with exact person edits on both
sides gave the right answer on both after decoding.

For instance, on salt 0 the public card for Kristofer Ganaka read
`Liam Morissette`. The two [Desktop](../transfer.json) and
[demo](transfer.json) releases were `operator=Bennie+Perry&task=retry`
and `operator=Liam+Morissette&task=retry`. Parsing recovers the space.
It cannot turn Bennie Perry into Liam Morissette.

## Reproduction

Use the [primary setup](../README.md#evidence-and-reproduction) and
the [Desktop transfer run](../transfer.md#reproduction) first. Use the
local demo assets listed in [the manifest](../../../evaluation/models.sha256).
From the repository root, continue with the same shell variables.

```sh
npm run demo:build
w="$d/demo"
web="$w/results"
mkdir -p "$web"
node e2e/linkage-demo.ts "$w"
node "$t/score.ts" "$w" "$web" worker
python3 -B "$t/report.py" "$web" > "$web/summary.csv"
node "$t/transfer-score.ts" "$w" "$web"
python3 -B "$t/transfer.py" "$web" > "$web/transfer-summary.csv"
node "$t/release-pairs.ts" "$d" "$w" "$web"
python3 -B "$t/pipelines.py" "$out" "$web" > "$web/pipelines.csv"
```

Compare [trials](trials.csv), [cards](transfer-cards.csv),
[queries](transfer-queries.csv), [transfer counts](transfer-summary.csv)
and the two paired tables. Use the separate [reader](readers.md#reproduction)
and [directory](rotation.md#reproduction) steps to extend the analysis.

In the paired table, `all` includes misses. Coverage breakdowns are
populated only there, with partial, absent and exact counts specific
to private transfer queries. Use `both` for common coverage, `slots`
for readable required fields, `readable` for all four incident slots
and `exact` for common exact person edits. Ticket changes refer to
answer classes. Directory changes compare actor choices. Never add
`parsed` to the five raw formats. It is the same form read again.
