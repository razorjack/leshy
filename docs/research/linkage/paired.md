# The same number of answers, on different tickets

[Study design](extensions.md) · [Worker results](paste.csv) ·
[Summary](paste-summary.csv) · [Example outputs](paste-examples.json)

We changed how four lines were submitted. First scrub three lines
and a follow-up separately. Then append the follow-up to the three
lines and scrub once. Finally move it before them. The text of
each individual line, the salt and the question stay fixed. Our
reader has to tell which of the first two actions belongs to the
follow-up author. A parser looking for literal text around each
field can abstain if a timestamp or a technical term also changes.

On full names, 262 of 576 trials from 38 of the 72 layouts had all
four names covered and all four slots readable in every arrangement.
The reader answered **258/262** questions correctly both separately
and after appending. Appending gained four answers and lost four
others, each direction spanning three layouts with one in common.
The reader abstained on each of the other questions. Moving the reply
first gave 261/262, with four gains and one loss against separate
submission. All eight salts gave the same counts.

## What moved?

In `dispatch09`, Kolya Pranick recorded a payment change and then
reopened a return. Scrubbing separately gave Cathryn Watsica twice.
After appending, the payment change still belonged to Cathryn Watsica.
The person reopening the return became Krajcik, Emmerich and Bogisich.

In `handoff05`, Isen Rowden appeared in the queue, a failed job and
the follow-up. At first the queue and failed job shared a company
name. Appending the reply made the queue and reply agree instead.
The reader gained a correct answer on the reply and lost one on the
failure. Agreement between two occurrences does not imply a coherent
account of all three.

After seeing these eight transitions we [replayed](types.json) all
eight through the unmodified generator, on the primary salt. Check
the exact same four boundaries after adjusting for the newline.
Supply the observed person or organization type and corresponding
detector, without any inferred name owners. First reconstruct both
complete outputs. Then exchange the four assignments, leaving the
documents split or joined as before. In every case, both original
reconstructions matched and both exchanges reproduced the opposite
output byte for byte, comparing split outputs joined with a newline.
The assignment vector suffices for these changes. We did not isolate
which stage chose the assignments. The [hook](../../../scripts/studies/linkage/type-hook.ts)
replaces detection only in the Node replay.

## Conditioning changes the answer

For the primary salt with full names, relaxing the requirement that
the templates survived leaves 501 fully covered trials. There the
separate and appended presentations yielded 310 and 345 correct
answers, with 15 losses and 50 gains. On all 576 trials there were
328 and 382 correct, with 25 losses and 79 gains. Appending uncovered
276 previously covered letters or digits across 14 trials, including
27 whole-reference losses. It covered 443 new positions in 36 trials.
More correct answers can coexist with direct exposure. These are
edits to annotated text, not a measure of output confidentiality.

The [additional formats](../../../scripts/studies/linkage/paste.ts)
use the same operators. Here are correct follow-up answers on the
primary salt, restricted to fully covered, readable trials in all
presentations. Different rows include different subsets.

| Failure / reply | Trials | Separate | Appended | Prepended |
| --------------- | -----: | -------: | -------: | --------: |
| Full / full     |    262 |      258 |      258 |       261 |
| Last / last     |    233 |        0 |       17 |         4 |
| Full / last     |    224 |        0 |       34 |         5 |

In the last row, appending helped on 13 layouts and prepending on
two. Appending also linked the reply to the failure on 23/111
same-person pairs, up from zero. For different people sharing a last
word, appending raised both true and false reply-to-failure links
from 66/108 to 108/108. The underlying text is then identical for
either owner. These controls demonstrate an information limit.

The table contains repeated trials from the same layouts. One new
line can alter the earlier three lines through the model, rules or
generator. Testing them individually cannot predict the joint result.

## Check the records

In [paste.csv](paste.csv) each run of three decisions records separate,
appended and prepended answers in that order. Coverage uses four slots
per condition in action, action, failure, reply order. Readable requires
all four parsed values and, where applicable, a nonempty email local
part and domain. Lost and gained compare individual letters and digits
with separate submission. Whole losses go from any coverage to none.
The same input and salt produced identical results on all 8,640 checks
overlapping the cache-cleared study. The [receipts](paste-worker.json)
cover 74,304 logical requests. Cache reuse was limited to overrides on
identical input. The three family manifests record physical batch hashes.

From the [primary setup](README.md#evidence-and-reproduction), keep
the same work directory. Check each regenerated CSV against its
namesake here and compare parsed JSON. The example selector takes all
eight full-name transitions above and the first qualifying full-name
to last-word gain confined to appending in each family.

```sh
node e2e/linkage.ts "$d" paste-handoff paste-dispatch paste-multilingual
node "$t/paste-score.ts" "$d" "$out"
node "$t/paste-examples.ts" "$d" "$out"
node "$t/types.ts" "$out"
python3 -B "$t/extensions.py" "$out" paste > "$out/paste-summary.csv"
```
