# Which part of a service rule transfers?

The original [service comparison](service-pairs.md) combined familiar
vocabulary and familiar syntax. The word lists and layouts in its second
split were visible during rule development. Here we test three factors
separately, keeping both engines frozen at `04a752c` and `1a00b6f`.

## Protocol written before measuring outputs

Use the [crossed generator](../../scripts/studies/service-pairs.ts).
Each factor has two levels. In order, they change the service name,
the command, and the surrounding syntax. The familiar levels come from
the original second split, excluding the commercial-only layout. The
other levels deliberately fall outside the service-pair matcher. For
example, `publish` replaces `notify` in one call. The author knew the
matcher. This is a test of dependence on particular vocabulary and
syntax. It cannot estimate a rate of transfer to ordinary user input.

Keep the ten vocabulary pairs aligned by index. Each appears in six
layouts, three styles and seven identity conditions. In each of eight
cells this gives 180 clean and 1,080 sensitive documents. There are
60 vocabulary-by-layout combinations per cell. The three styles in
each combination are related measurements. Person substitutions erase
the service choice, leaving 9,360 distinct inputs in 10,080 rows.

For each WebAssembly pipeline, use exactly the same decoded predictions
for both engines. Report baseline clean alarms, cleared and new alarms,
changed outputs, newly uncovered annotated units, newly damaged controls
and the four-context result from the original study. Count combinations
with at least one baseline alarm and combinations where all baseline
alarms clear. Keep denominators separate by cell. In particular, with
fewer than ten baseline alarms there is little room to measure a gain.

If the familiar cell clears at least 85% of baseline alarms and the
all-other cell clears under 25%, treat the improvement as specific to
the original inputs. If the all-other cell clears at least 70%, inspect
what transfers despite the vocabulary and syntax restrictions. These
are descriptive thresholds suggested before the experiment. No samples
are independent draws from a target population. Do not change the
engine in response to individual cells during this comparison.

Use the [paired runner](service-pairs.md#reproduction) with
`service-pairs-familiar-familiar-familiar` through
`service-pairs-other-other-other`. The order is service, command, layout.

## Results

The precision gain depended on **all three factors** in this test.
Changing any one removed the entire clean-alarm improvement. Neither
pipeline introduced a clean alarm or lost a marked source unit in
any cell. See the [paired results and digests](service-cross.csv).

Each entry below gives alarms cleared divided by alarms before the
change, out of 180 clean documents per cell and pipeline.

| Service  | Command  | Layout   | Desktop GLiNER X-Small | Demo Newmean Small |
| -------- | -------- | -------- | ---------------------: | -----------------: |
| Familiar | Familiar | Familiar |              127 / 147 |            85 / 85 |
| Familiar | Familiar | Other    |                0 / 159 |             0 / 80 |
| Familiar | Other    | Familiar |                0 / 178 |            0 / 103 |
| Familiar | Other    | Other    |                0 / 177 |             0 / 88 |
| Other    | Familiar | Familiar |                0 / 166 |            0 / 134 |
| Other    | Familiar | Other    |                0 / 168 |            0 / 103 |
| Other    | Other    | Familiar |                0 / 174 |            0 / 136 |
| Other    | Other    | Other    |                0 / 176 |            0 / 111 |

The conclusion survives grouping the three spellings together. In the
familiar cell, the desktop pipeline cleared every prior alarm in 47 of
57 affected combinations, and the demo did so in 48 of 48. With all
three factors changed, 60 combinations had alarms on desktop and 59 on
the demo. Neither pipeline cleared any of them. Each cell has enough
baseline alarms to apply the thresholds fixed in `4de8a28`.

The four-context measure requires the right mask in the original clean
record and in three versions with unrelated or matching declarations.
Exact sets rose from 33 to 158 of 180 on desktop and from 90 to 180 on
the demo in the familiar cell. The other seven cells had no change on
that measure. Individual sensitive documents could still improve. For
example, changing all three factors on the demo left the clean alarm
count at 111 but resolved 28 unsafe documents. On desktop, the same
comparison changed no output at all.

A replay by identity condition explained that difference. Outside the
familiar cell, **every** changed output came from variant 3, in which
the command itself has a legal suffix such as `Create Account LLC`. This is a
business in the test. The changes here protected marked text without
improving clean-alarm counts. To reproduce the final seven CSV columns,
tally unequal result digests by the last component of each row ID inside
the paired loop. Variants 0 through 6 are clean, person, service with a
legal suffix, command with a legal suffix, service declared elsewhere,
command declared elsewhere and unrelated person.

We reused decoded predictions across revisions, verified the local
model files and ran the two WebAssembly backends under Node. This
comparison targets the boundaries of one matcher. It does not show
that every service outside the development set fails or that all
rules based on word lists have this behavior. A stronger estimate
would use logs collected from independently designed synthetic workflows,
without selecting examples based on membership in the matcher.
