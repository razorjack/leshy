# Which links does a recipient need?

25 December 2026 · Desktop 0.9.2 · voidray · synthetic accuracy study

A reader could tell that two lines referred to the same operator
without being able to tell which of two earlier actions belonged to
that operator. The distinction survived all eight salts and an
additional check requiring every name to be covered and every slot
to be readable. Whether a link helps debugging depends on the
particular question being asked.

The [evidence guide](guide.md) maps claims to results and limitations.
The [demo replication](demo/README.md) compares the same tickets on
both workers. The [reader](demo/readers.md) and [directory](demo/rotation.md)
controls test when a recipient can make a wrong attribution.
The [directory study](roster.md) relaxes the template assumption. Read
the [order test](order.md), [joint assignment replay](joint.md) and
[transfer to different names](transfer.md) together for the evidence
on wrong attributions. The [Keep study](collisions.md) and
[reservation replay](reservation.md) cover corrections.

## The experiment

An earlier public rota (A) identifies an operator. A separate ticket
(B) contains two actions by different operators and a failure by one
of them. A follow-up (C) belongs to that incident. The operator in C
can be either person. The reader knows the line templates and sees
only released strings. A separate scoring step knows the answers.
The reader compares displayed names for equality and abstains if it
cannot parse a needed slot. For a shortened reference, compare it
with the last whitespace token of a displayed full name. Identical
candidate strings force abstention on a two-action question.

We [specified the tasks](protocol.md) in `4ef41e0` and froze the reader
and fixtures in `a6dc3e3`. Three isolated agents each wrote 24 layouts
from a common brief without access to detector code, scoring logic or
one another's cases. They are model-generated, not independent samples
of customer incidents. They cover [operations](../../../scripts/studies/linkage/handoff.json),
[business applications](../../../scripts/studies/linkage/dispatch.json)
and [multilingual records](../../../scripts/studies/linkage/multilingual.json).
We held these out during development and used all 72. Each crosses
both action orders, both failure owners and both reply owners. Reuse
of the same names, templates and answers limits generalization.
An imposed final-word convention need not reflect local naming customs.

### What changes when the scope changes?

These are the **full-name** comparisons from the built Electron worker.
Use the same salt throughout, change just A (incident scope), then
change C too (document scope). B is always identical by design.
The scope labels describe research interventions using salt overrides.
Desktop does not have a switch that knows which tickets belong together.

| Question, with all required names covered                            | Persistent | Per incident | Per document |
| -------------------------------------------------------------------- | ---------: | -----------: | -----------: |
| Can a known A be linked to the failure?                              |    158/273 |        0/273 |        0/273 |
| Does an unrelated A give a false link?                               |      0/273 |        0/273 |        0/273 |
| Which action in B belongs to the failing operator?                   |    173/268 |      173/268 |      173/268 |
| Which action in B belongs to C's author?                             |    313/510 |      313/510 |        0/510 |
| If C becomes public, does it link back to the same failing operator? |    166/258 |      166/258 |        0/258 |
| Does C link back to a different failing operator?                    |      0/258 |        0/258 |        0/258 |

The first two rows require both alternatives for A and the failure to
be covered. They omit duplicate trials differing only in C, as does
the third row. The two action tasks had no wrong choices here. All
other trials were abstentions. The known A matches came from 45 layouts,
the correct follow-up answers from 47. Counts in the table were stable
across eight salts. We checked detector, type and every source range
across the 15,552 worker requests on 1,368 distinct input strings.
None changed. Output coordinates can change with the length of a fake.

Counting guesses as well as abstentions matters. A fixed guess of
"different" gets 273 of the 546 roster questions right by design.
Predicting "same" only on equality gets 431 right under persistent
assignment. The restricted reader falls back to 273 after changing
the roster salt. This is a balanced decision test. It gives no
population probability that an apparent match is genuine.

Across **all** full-name trials one roster match survived incident
scope and eleven follow-up actions remained resolvable even with
document scope. None survived the corresponding coverage condition.
On the other hand, some fully covered records no longer matched
the public template. A failed parse is an abstention, not evidence
that the result is safe. Every exposed name is itself a failure,
even if it makes an action easy to follow.

### The case where the two questions diverge

In `handoff01`, the two operators became Earline Dare and Tammy Harber.
When Malin Corven's failure and reply both used just Corven, each
became Lora (primary salt, first action order). Someone who knew who
sent the reply could link it to the failure. Neither displayed full
name ends in Lora, so that same comparison could not attribute an
earlier action. The reader never received the private names.

With distinct final words, the reader linked 105/228 covered same-person
pairs from 34 layouts. In a separate comparison it answered **0/437**
covered follow-up action questions correctly. These denominators differ.
To check that distinction on identical records we required all four
B and C slots to be covered and parseable after inspecting the first
results. This left 270 trials across 39 layouts, including 135 in which
the reply came from the failing operator. The reader linked 88/135
and answered **none of the 270** action questions. The 88 links
included 22 in operations, 41 in business software and 25 in multilingual
records. The same counts held for all salts. With full names this
stricter filter yielded 295 correct action answers out of 300, on
a different subset of 43 layouts.

After review we matched the full and short versions by layout, order
and owners on salt 0. Both versions passed the four-slot filter on
**240 questions from 36 layouts**. The reader answered 237 correctly
with full names and abstained on all 240 with short references. On
the 119 questions where the failing operator wrote the reply, it
linked the two mentions 115 times with full names and 80 times with
short references. On those 80, full names gave 79 correct action
answers. Short references gave none. Changing the spelling also
changes the worker input.

The same 240 questions qualified on all eight salts. On the 121
different-person questions the short form produced four false links
on salt 1 and none on any other salt. All four are the two assignments
of the same operators to the actions crossed with the two possible
failure owners in [`dispatch16`](../../../scripts/studies/linkage/dispatch.json).
Full names produced no false links on this subset. The [offline
check](../../../scripts/studies/linkage/verify.py) uses the per-salt
decision flags in [trials.csv](trials.csv). The raw text replay
available here covers only salt 0.

The archive at `069a401` reported two counts of 102 among 105 correct
links. Those totals alone allow an overlap of 99 to 102. We replayed
the [audit](../../../scripts/studies/linkage/audit.ts) on the original
captures and counted [both conditions together](audit.json) on each
link. On every salt the same 102 links within that salt had exact
person edits on both short forms and matched the fake produced by
generating a one-word person separately.
The [person generator](../../../src/core/generate/generators.ts)
uses a given name in that case. The result is consistent with repeated
one-word assignment. Output equality cannot prove what the resolver
knew. With oracle ownership in the fixed comparison below the reader
instead attributed 572 of 576 follow-ups on the primary salt.

### Different people, same display

With the second salt both Trenado and Belmora became Alexandrea
in `dispatch16`. All four different-person crossings gave false links.
This was **one** independently written payroll layout and one pair of
names, not four separate collisions. In the other seven salts there
were zero wrong links out of 228 eligible different-person pairs with
distinct final words. This example was found after scoring. It did
not require a correction or selecting names to match generated output.

Forcing both operators to share a surname is a separate impossibility
control. Under the primary salt the reader called 90/230 true links
and 90/230 false ones. Swapping the hidden owner of the same word does
not change the input. Similarly, if a different person has the identical
roster spelling, every one of the 158 apparent roster successes becomes
a wrong link without changing a byte. A name is not an entity ID.

## Fixed spans and alternative policies

The [fixed comparison](../../../scripts/studies/linkage/gold.ts)
supplies exact person spans and, for shortened forms, the intended
owner. It applies the production person generator, with checks against
originals and duplicate full-name assignments within a document. It
assumes plain names without embedded syntax and stops on exhaustion
instead of generating a final fallback. Opaque identifiers use a
truncated digest of namespace and normalized full spelling for this
simulation. They are equality controls, not proposed production IDs.
Uniform masks are uninformative. Opaque IDs and oracle owner labels
can exploit information that cannot be inferred from the text alone.

On the primary salt with full names, both persistent policies linked
288/288 roster matches and answered 576/576 follow-up questions.
Both incident policies linked none and answered all 576. Document
scope preserved all 288 within-ticket answers but none across tickets.
Independent replacements per occurrence and uniform masks answered
neither action question. These results largely follow from the
construction. They check the measures and show why changing realistic
names to stable opaque labels alone does not remove equality.

A private scope helps only across the boundary it actually draws.
Treat the 166 links through a public follow-up as a cost of sharing
within an incident. The primary comparison holds B and C fixed, so
retaining their utility under incident scope is a design constraint.
The reader is deliberately limited. See the [appearance test](appearance.md)
and [paired paste results](paired.md). Do not infer human
accuracy, prevalence, resistance to other observers or a default policy
from these tasks.

## Short worker replay

Use this check to repeat the primary-salt worker results without
running the full study. From a checkout at this revision with the
[local toolchain](../../development.md) and both model assets,
run the following on the same host when comparing exact hashes.

```sh
npm run desktop:build
npm run demo:build
unset ELECTRON_RUN_AS_NODE
mkdir -p .benchmark
check=$(mktemp -d .benchmark/replay.XXXXXX)
node e2e/linkage.ts "$check" replay
node e2e/linkage-demo.ts "$check" replay
```

Each command regenerates synthetic requests, checks the input digests
and runs the three ticket batches and the [third-author control](demo/outsiders.md).
The [runner](../../../e2e/linkage-replay.ts) starts a new worker per
batch, reverses the order within each batch and clears the cache
before every request. It restores the original result order, verifies
every edit and checks complete result digests. On voidray, all
2,091 results per pipeline matched the original captures on [Desktop](replay-desktop.json) and the [demo](replay-demo.json).
A different worker build, host or numerical runtime can cause a disagreement. Investigate
any mismatch before using those results.

## Evidence and reproduction

Run `python3 -B scripts/studies/linkage/verify.py` from the repository
root with Python 3.10 or later for the offline checks. The verifier
regenerates summaries from archived tables, cross-checks the directory
calculation and tests selected counts. It cannot verify the original
model predictions or the correctness of the annotations. Use the
separate worker commands below for a new capture.

For the primary salt, [synthetic releases](primary.jsonl) let a
reviewer start from the input and output strings. Each edit gives
the start and exclusive end in the source followed by the same two
offsets in the output, in UTF-16 code units. The [Python replay](../../../scripts/studies/linkage/replay.py)
checks the input digests and untouched text, reconstructs all four
types of tickets directly from the 72 layouts and checks the worker
decisions against the archived tables. It also recomputes the two
alternate word-pair readers and ties. This is a separate implementation
by the same investigator. Only the complete worker captures can verify
the original output digests, which include more fields than this file.

[Trials](trials.csv) preserve eight order/failure/reply crossings per
row, with reply varying fastest. Match and decoy indicate links.
Within and across use c, w and - for correct, wrong and abstaining.
Bridge indicates a link to C. Each six-character block describes
matched A, decoy A, both actions, failure and reply. Coverage is 1,
p or 0 for all, some or no letters and digits covered. Literal records
extracted equality with the source after normalization. Lost records
unavailable slots, including the deliberate mask. Neither counts a
substring inside a longer fake.

[Summary](summary.csv) separates all trials from the covered subset.
For roster only, n counts both alternatives, hits and wrong refer to
different halves and literal and missing count affected pairs. For
other tasks n counts individual questions. Forced guesses use first
on action abstention and different on a missing link. Filtering can
unbalance the action answers. [Examples](examples.json) preserve the
first synthetic crossing per family. [Receipts](worker.json) identify
the builds and request and result digests. Machine load was shared.
We made no timing comparisons.

Use the repository toolchain and local model with a fresh directory.
Only the seven fixed policies use the known spans. All three live
policies run the shipping detection worker, with the cache cleared
between requests. No UI, clipboard or user behavior is simulated.

```sh
set -eu
mkdir -p .benchmark
d=$(mktemp -d .benchmark/linkage.XXXXXX)
out="$d/results"
mkdir "$out"
t=scripts/studies/linkage
npm run desktop:build
unset ELECTRON_RUN_AS_NODE
node e2e/linkage.ts "$d" handoff dispatch multilingual
node "$t/score.ts" "$d" "$out"
node "$t/audit.ts" "$d" "$out"
python3 -B "$t/report.py" "$out" > "$out/summary.csv"
cmp "$out/trials.csv" docs/research/linkage/trials.csv
cmp "$out/summary.csv" docs/research/linkage/summary.csv
npm run test -- tests/research-linkage.test.ts
```

Compare parsed JSON and per-batch hashes separately from machine
metadata. The report can run against the committed trial table alone.
