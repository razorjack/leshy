# When a Unique Pseudonym Points to the Wrong Operator

_What a name in one scrubbed log tells you about a name in another_

_Working draft v0.2 · December 26, 2026 · Unpublished_

## Abstract

We gave a program one labeled record and asked it to find the same
operator in a second export. It chose a line only when exactly one
displayed name matched. In our synthetic logs, the only match could
belong to somebody else.

Leshy Desktop 0.9.2 can give two people the same pseudonym in separate
files. Put both people in one file and the first can keep the name
while the second gets another. We traced how that second choice can
even change the name of a third person.

We held private messages fixed and changed how we scrubbed a public
directory. After testing overlapping groups of 32 operators, we tried
32 disjoint groups with new names and five machine-generated message
formats. With single-word names, combining entries turned some ties
into correct choices and others into wrong choices under all eight
settings we tested for the generator. With full names, grouping
changed no decisions.

These tests measure what a program can infer under specified
conditions. We did not measure what people would believe or how
often these errors occur in real logs.

## Which line belongs to Wera?

Suppose you know that an earlier record was Wera's. Perhaps she
sent it herself. Leshy, a local tool that replaces sensitive data in
debugging text, had changed her name to `Braxton`.

Now you receive a file with one entry for Wera and one for another
operator. You don't know their order. Here is the entire scrubbed file.

```text
first_name=Braxton
first_name=Della
```

Our program looked for exactly one match to Wera's earlier label.
It picked the first line. **That line belonged to Ines.** Wera was
in the file, exactly as promised, but this time she appeared as Della.

![Wera appeared as Braxton in an earlier record. Whichever operator comes first now gets Braxton. With Ines first, Wera appears as Della.](operator-order.svg)

_Figure 1. The lower file is the example above. We chose the pair
because their separate exports matched. In each run the program knew
only Wera's earlier label and the current export. We show the original
names and order for scoring. [Desktop outputs](../linkage/controls.json)
· [Figure source](../../../scripts/studies/linkage/order-figure.py)_

**Ines on her own also became Braxton.** With both earlier records
labeled, you could see the ambiguity. With neither, you'd have no
reason to associate Braxton with Wera. With just Wera's record,
matching Braxton does exactly as well as always picking line one.
Each rule gets one of the two orders right.

We checked all four files in the desktop app. The displayed text
and the text sent to Copy agreed. We intercepted the clipboard write
in memory.

Leshy [derives a candidate](../../adr/0002-consistency-derivation.md)
from the value being replaced, its type and a private setting called
a salt. We reused the same salt across files for the order and
directory tests, then repeated the tests with different salts.

Within a document, the [generator](../../../src/core/engine.ts)
records which normalized source value claimed each replacement
string. If a different value would get that same string, the generator
tries again. It has no list of real people. This check applies to
whole names. Recognized parts of a longer name follow a separate path.
Each file starts with an empty table.

We [tested both orders](../linkage/order.md) of 1,090 pair and salt
combinations whose separate outputs matched. We used all 66 matches
among the authored first names and the first 128 matches per salt
from an English list across eight salts. The first entry always got
the shared name. In 1,090 controls with different separate outputs,
neither name changed on reversal. Each edit covered exactly the
intended value in both orders.

These trials were selected for a collision or its absence. What
happens if we group people before looking at their pseudonyms?

## When combining a directory breaks a tie

A recipient has a directory of known operators and a message about
a private incident. Even after we reorder the directory, the recipient
knows who each entry belongs to. Our program searches the message
for each displayed name between word boundaries, ignoring case and
normalizing Unicode. It picks an operator only if exactly one entry
matches. It abstains on a tie, no match or an unreadable directory.

For the short-name test we used the final word of each operator's
name in both files. We put each of 128 operators with distinct
final words into 72 message layouts. We [divided the operators](../linkage/joint-plan.md)
into groups of 32 in 16 ways. We scrubbed each directory entry
separately, then all entries together, then together in reverse
order. We kept each private message **byte for byte identical**.

Take a message about Corven that says Lora. Separately, Corven and
Serrovale both became Lora. The program abstained. Together, with
Corven earlier in the directory, only Corven became Lora. The program
chose correctly. Reverse the directory and only Serrovale became
Lora. Now the program was wrong.

### One pair accounted for every change

On the first salt we had 7,423 messages where Leshy covered the
operator's short name, meaning every marked letter and digit fell
inside a replacement. Each message had 16 directories containing its
operator, one per partition. Every public name received an exact
person edit.

| How we scrubbed the directory | Correct | Wrong | Abstained |
| ----------------------------- | ------: | ----: | --------: |
| Each entry separately         |  97,167 |   117 |    21,484 |
| All entries together          |  97,303 |   254 |    21,211 |
| Together in reverse order     |  97,304 |   253 |    21,211 |

Combining the entries changed 273 decisions. All had been abstentions.
Of those, 136 became correct and 137 became wrong. Reversing the
directory then changed **which person** the reader picked on all 273,
even though the totals moved by just one.

All 273 came from Corven and Serrovale. They appeared together in
three directories. To check whether surrounding text could explain
the result, we required the private name field itself to be readable
and to equal the shared name after normalization. That left 39
messages per operator across 44 layouts. In each of the three
directories the program chose the same operator for all 78 messages.
The resulting [117 right and 117 wrong](../linkage/joint.md) follow
from the equal counts. They tell us nothing about the odds that a
match in a real directory is wrong.

## How a third person loses a name

With another salt, reversing one 32-entry directory changed the
answer even for an operator who had no part in the original collision.
Of 60 covered messages about Lenčar, the program picked Lenčar for
56 and abstained on four. After reversal **all 56 choices went to
Vellard**. The four abstentions stayed put. These were different
messages about one person.

We reduced [that directory](../linkage/joint.md#a-third-name-changes)
to three `last_name` fields. The last row below preserves their
original order. The row above it reverses them.

| Input, in order           | Displayed names, in order |
| ------------------------- | ------------------------- |
| Pădurilă                  | Janie                     |
| Vellard                   | Janie                     |
| Lenčar                    | Ellis                     |
| Pădurilă, Lenčar          | Janie, Ellis              |
| Vellard, Lenčar           | Janie, Ellis              |
| Pădurilă, Vellard, Lenčar | Janie, Ellis, Garrett     |
| Lenčar, Vellard, Pădurilă | Ellis, Janie, Jay         |

Either colleague alone leaves Lenčar as Ellis. Together, in the
reversed order, they turn Lenčar into Garrett. A search for Ellis
now selects Vellard.

We suspected that Pădurilă took Janie, so Vellard tried again and
got Ellis. That would leave Lenčar looking for another name too.
But deleting a line also changes what the detector sees. Could we
get the same effect without touching the text?

### Changing only what the generator remembers

We reproduced the worker's assignments in the rules engine, then
[instrumented the assignment table](../../../scripts/studies/linkage/owners-hook.ts)
in a separate Node process. We kept the same salt and checked that
the engine continued to replace exactly the intended names.

- **Remove a reservation.** Let Pădurilă use Janie but skip recording
  that assignment. The three become Janie, Janie, Ellis. Record Janie
  as usual but skip recording Vellard's Ellis and they become Janie,
  Ellis, Ellis. Either change restores Ellis to Lenčar.
- **Insert a reservation.** Leave Pădurilă out of the input but mark
  Janie as taken. Vellard and Lenčar become Ellis and Garrett. Mark
  an unrelated name as taken instead and they stay Janie and Ellis.
- **Remove both colleagues.** Give the engine only Lenčar and mark
  Ellis as taken. Lenčar becomes Garrett.

After finding this example we screened all 22 pair and salt
combinations with identical isolated replacements, including case.
In four of the 44 orders across three salts the second operator
received a third operator's isolated name. The [interventions](../linkage/owners.json)
worked in all four. Two examples share Vellard and Lenčar. We also
checked the reduced Lenčar example in the [desktop interface](../linkage/joint.md#do-these-examples-reach-the-application).
Only the research replay could change the assignment table.

## A new set of 1,024 surnames

For a [second test](../linkage/transfer-plan.md) we used 1,024
other surnames, each with a distinct given name. We formed 32 disjoint
groups of 32 before looking at replacements. Node generated five
formats per private message. The names come from the same library
family that Leshy uses to generate replacements.

On the first new salt, combining entries changed 30 of 5,093 decisions
with a covered short reference and the operator present. **Seven pairs
in six groups** accounted for 29 ties that became choices. Thirteen
were correct and sixteen were wrong.

A seventh group lost one correct answer. Kathrada alone became Douglas,
but another operator was actually named Douglas. Leshy also rejects
candidates that match a detected original. Together, in either order,
Kathrada became Hilda. The private form still said Douglas. The
program abstained. Across the other seven salts we again saw ties
turn into both correct and wrong choices, with 14 to 40 changed
decisions per salt.

We found [another three-person example](../linkage/transfer-owners.json)
during review. With Yost and Osei ahead of Hahn, the program chose
Osei instead of Hahn in all five formats. Removing either earlier
operator restored Hahn's isolated name in a reduced rules replay.

**With full names, grouping changed no displayed name under the
program's comparison and no decision in either directory study.**
Even so, the program found no matches in 1,023 covered full-name
forms on the first new salt. [Parsing the forms](../linkage/transfer.md)
and searching just the operator field recovered 280 correct answers.
That changed both the decoding and where we looked.

## What does a repeated name buy us?

There is a good reason to want names to stay the same between exports.
Someone shares a failed deployment, then sends a follow-up. You want
to work out what that person did earlier.

Here is a [synthetic ticket](../linkage/primary.jsonl) after scrubbing.
The first two lines describe different operators. The third records
a failure.

```text
deployctl[421]: actor='Earline Dare' action=freeze lane=canary
deployctl[449]: action=pin image=web:rc7 requested_by='Tammy Harber'
deployctl[531]: publish failed for Lora (manifest unknown)
```

The follow-up was scrubbed separately.

```text
deployctl[605]: actor='Lora' action=inspect target=registry/cache
```

**Did the person inspecting the cache have a failed publish?**
The two appearances of Lora suggest yes. In this case that's right. If
you learn who sent the follow-up, you also have a clue about whose
publish failed.

**Did that person freeze the lane or pin the image?** Neither Dare
nor Harber matches Lora. The same clue gives you no answer.

In the original, Malin Corven pinned the image. Both later lines
referred to this person as Corven. When we wrote Malin Corven in
both places instead, Leshy displayed Tammy Harber in both. Now you
can follow the name all the way back to the second action.

### The same questions with two spellings

We [specified the questions](../linkage/protocol.md) before scoring
72 synthetic layouts. Three AI agents wrote 24 each from a shared
brief without seeing the detector, scoring code or each other's
cases. We swapped the operators between the two fixed actions and
varied independently who had the failure and who replied. We tried
all eight combinations with both spellings.

This program knew the field templates. For a short reply it compared
the displayed reference with the last word of each displayed full
name. For a full reply it compared whole names. Only a unique match
counted as a choice. The last-word convention won't fit every naming
system.

After seeing the results we [restricted the comparison](../linkage/README.md#the-case-where-the-two-questions-diverge)
to questions where both spellings left all four names covered and
all four fields readable. The same 240 of 576 questions from 36
layouts qualified on every salt. Here are the first salt's results.

| What could the reader do?                                        | Full names | Short references |
| ---------------------------------------------------------------- | ---------: | ---------------: |
| Link the failure and reply when both referred to the same person | 115 of 119 |        80 of 119 |
| Identify the reply author's earlier action                       | 237 of 240 |         0 of 240 |

On the 80 questions where short references correctly linked the
failure and reply, the program couldn't choose an action even once.
With full names it picked the right action on 79 of those same
questions. Changing the spelling also changes the detector's input.

On 121 of the 240 questions the failure and reply concerned different
people. Neither spelling produced a false link on the first salt.
On the second, short references produced four false links, all
variations of one pair in [one payroll layout](../../../scripts/studies/linkage/dispatch.json).
The other six salts produced none.

## What if neither operator replied?

So far the author of the follow-up always performed one of the two
actions. We let a third person reply and asked the same question.
Here is one Desktop output with the failure line omitted.

```text
time=08:10 level=INFO msg="paused compaction" stream=orders actor="Lindsay Hickle"
time=08:12 level=INFO actor="Josefina Hand" msg="added broker" rack=west
time=08:20 level=INFO msg="requested lag report" actor="Serena Hodkiewicz" scope=cluster
```

We tried a program that knew which lines were actions and which was
the reply but had no field templates. It looked for adjacent words
shared by the reply and one action, discarding
pairs that occurred in both actions. A two-word name could supply
the match. So could **`INFO msg`**. Those words occur together in the
reply and only the first action. The reader chose the person who
paused compaction.

Changing `msg` to `note` in the reply made the reader abstain. Moving
the actor field in front of the message, keeping every word, switched
the choice to the person who added the broker. We made those edits
to the released text. Leshy never processed the changes.

We developed this reader after seeing earlier results. For a
[matched check](../linkage/demo/outsiders.md) we kept 179 cases from
50 layouts where both Desktop and the web demo covered the two
action names and all three possible reply names. Each case gave us
two questions with an operator replying and one with somebody else
replying. The program saw one reply at a time.

When one of the two operators replied, the program got 310 of 358
questions right on Desktop and abstained on the rest. On the 179 unrelated
replies it chose an operator 29 times across eight layouts. **Every
one of those 29 choices survived removing the names** and the edits
that touched them. A reader that knew the field templates answered
only 220 of the same 358 questions correctly but made no choices on
the unrelated replies.

Without the coverage filter, the word-pair program assigned 34 of 288
unrelated replies to an operator. The two-operator test alone would
have rewarded a program for using clues that also made it choose
someone when the correct answer was nobody.

## What should stay consistent?

The risk of invented names suggesting invented relationships has a
history. [Stubbs et al. (2015, p. 728)](https://groups.csail.mit.edu/medg/ftp/psz-papers/2015%20Stubbs.pdf#page=12)
describe how a limited supply of replacements could make unrelated
mentions in clinical records appear connected. In a German email
corpus, [Eder et al. (2019, §5.1)](https://aclanthology.org/R19-1030.pdf#page=6)
describe keeping an ambiguous initial compatible with more than
one person. Preserving uncertainty can be a useful property.
Log anonymizers also have a long history of checking for reuse.
[FLAIM (2006)](https://www.usenix.org/legacy/events/lisa06/tech/full_papers/slagell/slagell_html/index.html)
keeps a second table of addresses already assigned when it permutes
IP addresses.

[Sandnes](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0260569)
describes a system for study participants that records collisions
so it can resolve them during later lookups. Leshy starts each file
afresh. Our question was what happens when two files agree on a
name and disagree on who received it.

There is a practical way to test for this. Alongside the annotations
that say which mentions refer to the same person, such as those in
the [Text Anonymization Benchmark](https://aclanthology.org/2022.cl-4.19/),
write down a question someone needs to answer from the result.
[Tau-Eval](https://aclanthology.org/2025.emnlp-demos.16/) makes the
choice of task explicit when evaluating privacy and utility. For a
debugging tool, we would include four checks.

1. **Give the reader a history.** Try no earlier record, one labeled
   record and both. Keep the current export fixed. State who knows
   each label.
2. **Change the export boundary.** Process a directory separately,
   together and in reverse order. Keep the private message fixed.
   Track who was chosen, including switches between two wrong people.
3. **Separate the questions.** Can the reader link two references?
   Can it identify the action? Count correct choices, wrong choices
   and abstentions separately for each question.
4. **Let the right answer be nobody.** Send a reply from an outsider.
   Remove the names and check whether the program makes the same
   choice from the remaining text.

### Should Leshy change its default?

We would keep Desktop's saved salt for now. That's a product
judgment. We [simulated sharing boundaries](../linkage/README.md#what-changes-when-the-scope-changes)
by setting salts ourselves. We knew which files belonged together.

With one salt throughout, the template reader correctly attributed
313 of 510 full-name replies with both actions and the reply covered.
In a separate test it linked 158 of 273 covered failures to a known
operator in an earlier public record. No unrelated control record
produced a link.

Giving only the public record a different salt removed all 158 links
and preserved all 313 correct answers. The incident and reply stayed
identical by design. But if the reply itself became public and its
author was known, the same grouping still linked 166 of 258 covered
same-person replies to the failure. Giving the reply its own salt
too made this reader abstain on all 510 covered action questions.

Correct grouping removed public links without costing action answers. We haven't
measured how often senders can choose it correctly, what happens
when two tickets turn out to describe one outage, or the relative
costs of a missed connection and a mistaken attribution.

For the deployment ticket, we want someone to see that the person
inspecting the cache also pinned the image. They can do that without
knowing Malin Corven's name. For Wera, the useful answer may be
“I can't tell.” There really is only one Braxton in that file.
It's Ines.

## Reproducing the results

The [evidence guide](../linkage/guide.md) links the designs, cases,
worker receipts and limitations. We used synthetic data throughout.
Desktop 0.9.2 ran GLiNER X-Small in Electron. The [demo comparison](../linkage/demo/README.md)
used Newmean Small in Chromium. They share the replacement engine.
We used the demo to check selected results, without attributing
differences to a model alone.

From the repository root, run `python3 -B scripts/studies/linkage/verify.py`
with Python 3.10 or later and assertions enabled. It replays the
primary ticket decisions from saved strings, checks the directory
counts and regenerates the tables and figures. It uses archived
outputs. The [worker instructions](../linkage/README.md#evidence-and-reproduction)
cover fresh inference, and the [generator instructions](../linkage/joint.md#reproduction)
cover the separate interventions. The [new vocabulary](../linkage/transfer.md#reproduction)
has its own capture and replay steps.
