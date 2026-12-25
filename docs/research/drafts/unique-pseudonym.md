# When a Unique Pseudonym Points to the Wrong Operator

_What a name in one scrubbed log tells you about a name in another_

_Working draft v0.1 · December 25, 2026 · Unpublished_

## Abstract

A developer knows that a colleague appeared as Braxton in a scrubbed
log. In a second log, exactly one line says Braxton. Does that line
belong to the same person?

We tested this inference in Leshy Desktop 0.9.2. We selected pairs
of people who received the same replacement name in separate exports.
When we put both people in one document, Leshy gave the name to the
first person and found another for the second. Reversing two lines
could therefore change who an earlier record appeared to identify.
We also reproduced a case where the second person's new name
displaced a third person's.

We held private messages fixed and varied how we scrubbed a public
directory of 32 operators. We repeated the test with 32 groups of
new names and eight different salts, the values Leshy uses to make
replacements repeatable. With single-word names, combining directory
entries turned some ties into correct choices and others into wrong
choices under every salt. With full names, grouping changed no answers.

A useful test of pseudonymization needs a question the recipient
wants to answer, a record of what they already know and a way for
them to say they can't tell. We measured the answers available to
specific programs. We did not measure what people would believe.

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

If you picked the first line for Wera, you picked Ines.

We ran the same two lines in both orders. The figure adds the original
names so we can score the choice. The recipient saw only the export
and knew Wera's earlier name.

![Wera appeared as Braxton in an earlier record. Whichever operator comes first now gets Braxton. With Ines first, Wera appears as Della.](operator-order.svg)

_Figure 1. We chose the pair because their separate exports matched.
The highlighted line is the only match in each file.
[Desktop outputs](../linkage/controls.json) · [Figure source](../../../scripts/studies/linkage/order-figure.py)_

Here is the missing piece of evidence. **Ines on her own also became
Braxton.** With both earlier records labeled, you could see why either
person might appear under that name. With neither record, the name
alone would give you no reason to pick Wera. With just Wera's record,
there is one plausible match in the file, and it can be wrong.

In this example, matching Braxton does exactly as well as always
picking the first line. We checked both orders and the two individual
records in the built desktop app. The displayed text and the text
sent to Copy agreed. We intercepted the clipboard write in memory.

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

We [specified the task](../linkage/protocol.md) before running the
Desktop worker. Three AI agents each wrote 24 synthetic layouts from
a shared brief without access to the detector, the scoring code or
one another's cases. We varied the action order, which operator had
the failure and which operator sent the reply. That gave eight
questions per layout. For each question we tried both spellings,
leaving the two earlier actions in full.

Our reader was a program that knew how to find each field from the
text around it. It compared displayed names, ignoring case. For a
short reference it compared the last word of each displayed full
name with the reference. It chose an action only on a unique match.
The reader had no access to the original names or Leshy's replacement
list. We scored its answers separately.

After seeing the first results we made the comparison stricter. We
kept a question only if, under **both** spellings, the worker covered
every letter and digit of all four names and the reader could still
extract all four fields. That left 240 of 576 questions across 36
of the 72 layouts on the first test salt.

| What could the reader do?                                        | Full names | Short references |
| ---------------------------------------------------------------- | ---------: | ---------------: |
| Link the failure and reply when both referred to the same person | 115 of 119 |        80 of 119 |
| Identify the reply author's earlier action                       | 237 of 240 |         0 of 240 |

On the other 121 questions the failure and reply concerned different
people. Neither spelling produced a false link. For the action question,
the reader abstained three times with full names and all 240 times
with short references. It could recognize many of the repeats without
connecting a single one to the right action.

These are [matched questions](../linkage/README.md#the-case-where-the-two-questions-diverge)
on a subset that both versions handled well enough to read. Requiring
short references to use the last word is a convention of this test.
It won't fit every naming system. Changing the spelling also changes
what the detector sees. To isolate how the generator handles competing
names, we turned to records where we could verify every edit.

## How a third person loses a name

Leshy [derives a candidate](../../adr/0002-consistency-derivation.md)
from the value being replaced, its type and a private setting called
a salt. We deliberately reused the same salt across exports in these
examples. That makes it possible to repeat a replacement without
saving a list of people's real and invented names.

Two different inputs can still produce the same candidate. Within
one document, the [generator](../../../src/core/engine.ts) remembers
which whole names it has already assigned. If a candidate belongs
to another identity, the generator tries again. A new document starts
with an empty table. An earlier export has no claim on the name.

We [tested both orders](../linkage/order.md) of 1,090 pairs selected
because the two names matched when processed individually. These
included 66 pair and salt combinations from the authored first names
and 1,024 from an English name list. In every case the first person
got the shared name. In 1,090 matched controls without that collision,
neither person's display changed on reversal. The fields received
exact person replacements in both orders. We selected the collisions
in advance of the order test, so these counts tell us what happened
once a collision existed.

In a directory of 32 operators, we found something harder to explain.
Lenčar usually appeared as Ellis. Two colleagues who both appeared
as Janie in separate records could change that. We reduced the
directory to three `last_name` fields. Here is what the Desktop
worker returned with test salt 6.

| Input, in order           | Displayed names, in order |
| ------------------------- | ------------------------- |
| Pădurilă                  | Janie                     |
| Vellard                   | Janie                     |
| Lenčar                    | Ellis                     |
| Pădurilă, Lenčar          | Janie, Ellis              |
| Vellard, Lenčar           | Janie, Ellis              |
| Pădurilă, Vellard, Lenčar | Janie, Ellis, Garrett     |
| Lenčar, Vellard, Pădurilă | Ellis, Janie, Jay         |

Read down the rows that end in Lenčar. Either colleague alone leaves
Lenčar as Ellis. Together they turn Lenčar into Garrett. Anyone using
an earlier record to look for Ellis will find Vellard instead.

The proposed explanation has two steps. Pădurilă gets Janie first,
so Vellard tries again and gets Ellis. Now Lenčar has to try again
too. We could test each step without changing the text of the
remaining names.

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

After seeing the directory example, we searched both orders of all
22 colliding pair and salt combinations in that panel. Four orders
across three salts gave a second person the isolated name of a third.
The [removal and insertion tests](../linkage/owners.json) worked in
all four. Two examples share Vellard and Lenčar. We also checked the
reduced Lenčar example in the [desktop interface](../linkage/joint.md#do-these-examples-reach-the-application).
Only the research replay could insert or remove reservations.

Letting two people use Ellis restored a familiar name at the cost of
making the two people indistinguishable by name in that file. That
is why we used the intervention to explain the result and left it
out of the app.

## When combining a directory breaks a tie

What happens if we group people without checking their pseudonyms
first?

Imagine a recipient with a staff directory and a message about a
private incident. Each entry in the directory comes with a known
identity and a scrubbed name. The recipient wants to know which
operator the message refers to. This time our reader knows how to
read the directory but has no template for the message. It looks for
a displayed name anywhere in the message, bounded by word breaks.
It picks an operator only if exactly one entry matches. On a tie,
a missing match or an unreadable directory, it abstains.

We took 128 operators with distinct final words and wrote a message
about each in all 72 layouts. We [divided the operators](../linkage/joint-plan.md)
into groups of 32 in 16 different ways. For each group we scrubbed the entries
separately, then as one document, then as one document in reverse
order. We kept each private message **byte for byte identical** across
the three searches. We also knew which operator each directory entry
represented after the reversal.

Take a message about Corven that says Lora. When we processed the
entries separately, both Corven and Serrovale appeared as Lora. The
reader abstained. When we processed the directory together with
Corven first in the pair, only Corven appeared as Lora. The reader
chose correctly. Reverse the directory and only Serrovale appeared
as Lora. The answer was now wrong. For a message about Serrovale
that also said Lora, the same choices had the opposite consequences.

### One pair accounted for every change

On the first salt, 7,423 private messages with short references had
the operator's name fully covered. Each had 16 directories containing
the operator, one per partition. Every public name received an exact
person edit. The resulting 118,768 decisions include many repetitions
of the same names and messages.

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
and to equal the shared name after normalization. That left 78 messages
from 44 layouts, each tried in those three directories. The reader
went from abstaining to being right 117 times and wrong 117 times.
That is [one collision observed repeatedly](../linkage/joint.md).

### A new set of 1,024 surnames

We [specified a second test](../linkage/transfer-plan.md) using
1,024 surnames absent from the authored cases. We assigned each a
different given name, put the operators into 32 disjoint groups of
32 and used eight new salts. We chose the groups without looking at
the replacements. Node produced five versions of each private record
using JSON, object inspection, a console table, an error string and
a URL-encoded form. These are synthetic combinations. The names come
from the same library family that Leshy uses to generate replacements.

On the first salt, combining the directory changed 30 of 5,093
decisions with a covered short reference and the operator present.
Seven different pairs across seven groups accounted for 29 ties
that became choices. Thirteen became correct and sixteen became
wrong. On each of the other seven salts we again saw both outcomes.

The remaining change cost the reader a correct answer. Kathrada had
become Douglas. Someone else in the directory was actually named
Douglas. Leshy avoids using another original value as a replacement,
so putting the names together made Kathrada become Hilda in either
order. The private form still said Douglas. The reader abstained.

We also found the [three-person effect](../linkage/transfer-owners.json)
again during review. Yost and Osei each became Ora alone. Hahn became
Nichole. With Yost first, Osei took Nichole and Hahn became Dawson.
All five separate messages about Hahn still matched Nichole. In a
reduced rules replay, removing either earlier operator restored
Nichole to Hahn. We chose this case after seeing the outputs.

The clearest limit was the spelling we tested. **With full names,
grouping changed no public assignment and no choice in either
directory study on any tested salt.** That leaves plenty of room
for the reader to fail. On the first new salt the reader found no
full-name matches in 1,023 covered forms. A space in a directory
name could appear as a plus sign in the form. Parsing the very same
outputs and searching just the operator field gave 280 correct
answers. That check changed both the decoding and where we looked.
[Results by format](../linkage/transfer.md)

## What if neither operator replied?

The directory tests assume a particular way of reading names. A
program can also make a persuasive-looking choice for reasons that
have nothing to do with the name.

We returned to the two-action tickets and let a third person send
the follow-up. Here is one Desktop output with the failure line
omitted. We asked which earlier action belonged to the reply author.

```text
time=08:10 level=INFO msg="paused compaction" stream=orders actor="Lindsay Hickle"
time=08:12 level=INFO actor="Josefina Hand" msg="added broker" rack=west
time=08:20 level=INFO msg="requested lag report" actor="Serena Hodkiewicz" scope=cluster
```

We tried a reader that could work without field templates. It looked
for adjacent words shared by the reply and one action, discarding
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

Without the coverage filter, the program still assigned 34 of 288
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

Our example adds a complication across documents. The redactor
successfully distinguishes two operators in the directory. That
very distinction makes an earlier, ambiguous name look decisive.
We can move the match from one operator to another while leaving the
private message untouched. We can also reproduce a change to a third
person by changing only which names the generator considers taken.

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

We would keep using the same salt across Desktop sessions for now.
Consider the
[full-name ticket experiment](../linkage/README.md#what-changes-when-the-scope-changes).
For the action question we required coverage of both action names
and the reply author. With one salt throughout, the template reader
correctly attributed 313 of 510 follow-ups. We separately gave it
an earlier public record for the operator named on the failure line,
then a control record for somebody else. With all three names covered,
the reader linked 158 of 273 failures to the right person. It linked
none to the control.

Giving just the public record a different salt removed all 158 links
and kept all 313 answers. The ticket and follow-up had stayed
identical by design. Giving the follow-up its own salt too took
the 313 correct answers to zero. The reader abstained every time.

A separate salt per incident sounds attractive if we assume the
sender always knows which documents belong together. But what happens
when two tickets turn out to describe one outage? And if a reply
later becomes public, its author can provide exactly the clue that
connected Lora to the failure. Our experiments used explicit salt
overrides. We haven't measured how people group their exports, how
often these collisions occur in real logs or what a mistaken
attribution costs compared with a missed connection.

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
