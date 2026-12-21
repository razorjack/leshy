# Article review and replication plan

December 21, 2026. Working notes after two GPT Pro reviews of `4c0d189`.
The reviews had selected reports and aggregate tables. The checks below
use the original synthetic desktop records. This is a proposal for a
follow-up, not a frozen protocol or a decision to publish.

## What changes in the articles

1. **How two redaction pipelines traded places on styled logs.** Keep
   the model-selection question. Distinguish the reach of each adapter's
   proposals from the behavior of a working redactor. On 864 controls
   GLiNER proposed spans on 778 and changed 406. Nym did both on 86.
   Counting any proposal that touches a letter can reward an adapter
   that marks every word. A stronger product comparison would run each
   stream through two deployable policies at comparable clean-alarm
   budgets chosen on separate development data.
2. **When correcting one detection exposes a different name.** Lead with
   [deleting and restoring a technical prediction](observations.md#correcting-one-technical-prediction-can-expose-a-name-on-another-line).
   Include the zero losses in 20,835 desktop and 6,362 demo deletions on
   the broad screen. The constructed collisions establish a mechanism.
   Test whether masking the technical occurrence and admitting it as
   evidence for repeats can be toggled independently. Cross those two
   decisions, hold other predictions fixed and check original positions
   after restoration. Keep [overlapping additions](exact-additions.md)
   separate. A second resolver without propagation can test overlap
   behavior only.
3. **Can the location of an edit reveal a surname?** Reserve a separate
   article for an observer experiment. [Existing probes](observations.md#the-location-of-an-unnecessary-replacement-can-give-away-a-surname)
   give the observer the original message. Compare that with knowing
   only the template and knowing neither. Hold out entire programs.
   Include unrelated names, genuine repeats and a guess based on name
   frequency alone. Vary whether the fake values agree while keeping
   edit locations fixed. Measure correct and incorrect guesses,
   abstentions and loss of genuine links at equal guess budgets.
   If knowing the template alone gives no reproducible advantage, keep
   the full-message example in article 2. Integrate the measurement
   checks below into the first two articles either way.

The [review register](literature/sources.csv) provides leads for the three
questions. Check the original passages before making claims about prior work.

## What the historical records show

The [stage trace](desktop-trace.csv) uses the same source score at both
stages. Count a whole miss if no letter or number in the annotation is
covered. Each system supplies its own frozen proposal list. Count Nym
whole misses minus GLiNER whole misses. A positive gap favors GLiNER.

| Presentation              | Mentions | Adapter gap | Final gap | Change in gap, percentage points |
| ------------------------- | -------: | ----------: | --------: | -------------------------------: |
| Plain                     |      687 |        +109 |       +97 |                            −1.75 |
| Whole block styled        |      687 |         +69 |        −2 |                           −10.33 |
| Marked values highlighted |      687 |         +39 |       −18 |                            −8.30 |
| Both styles combined      |    1,374 |        +108 |       −20 |                            −9.32 |
| All presentations         |    2,061 |        +217 |       +77 |                            −6.79 |

The final block lead is two mentions. Across all presentations the gap
narrows and GLiNER stays ahead. Removing the database family also changes
the winner on the combined styles. Keep the [primary desktop score](desktop-transfer.md#the-engine-reversed-the-order-on-the-same-proposed-spans)
separate. It discounts some organization connectors and checks output
collisions. Its styled gap is −23. Subtracting +108 from −23 mixes scores.

### Where a document flag misses a regression

On the December 20 panel, consider a change from one worker to the other.
Count each rendered mention that becomes a whole miss. Split those events
by whether the first worker covered all or just part of the identifying
text. Within the fully covered group, count events where a **different**
mention already made the document unsafe. These events leave the
document's unsafe flag set in both outputs.

| Change        | Partial to whole | Covered to whole | Of the latter, already unsafe | Affected documents | Distinct incidents |
| ------------- | ---------------: | ---------------: | ----------------------------: | -----------------: | -----------------: |
| GLiNER to Nym |              218 |              124 |                            25 |                 25 |                 15 |
| Nym to GLiNER |               51 |              217 |                            85 |                 74 |                 31 |

The last two columns describe the already-unsafe subset. All 25 and 85
new whole misses there have no replacement range touching the annotation.
Restricting the comparison to whole-block styling gives three such
mentions in two incidents and 20 in nine, respectively.

GLiNER has fewer whole misses overall (596 against 670). Yet of the
mentions wholly missed by only one worker, Nym fully covers 217 that
GLiNER misses, while GLiNER fully covers 124 that Nym misses. The 167
additional partial-to-whole changes toward Nym outweigh the 93 additional
covered-to-whole changes toward GLiNER. A desktop decision that values
these transitions differently needs an explicit reason for the weights.

These are post-hoc counts using the desktop score on 96 synthetic
incidents, each rendered nine ways. A mention can be missed repeatedly.
The records contain source ranges and output digests. They establish
a coverage change, without demonstrating what an observer could infer.
Verify source copying against the actual exports in a new run.

### Why the excess columns differ by 21

The [worker table](desktop-workers.csv) counts unmarked source UTF-16
units inside replacement ranges. The [transfer table](desktop-transfer.csv)
excludes terminal styling commands from this count. Both tables use
visible units for paired damage and restoration. For Nym the totals
are 1,706 raw and 1,685 visible. All 21 units come from seven styling
units in each of three highlighted placements of `deployment/jar`.
The line and visible-input variants have the same difference. A range
covering a command does not establish that the exported command changed.

### Reproduce the historical audit

Use the December 20 [worker runs](desktop-transfer.md#worker-controls-and-replication).
Set `DIR` to the directory of independent worker JSON records and run
the following from the repository root with `node --input-type=module`
on standard input. Check the output digests against the worker table.
Each row prints the destination worker, presentation, new whole misses,
the subset previously covered, the subset already unsafe, its document
and incident counts and how many of those mentions were untouched.

```js
import { transferPanel } from "./scripts/studies/transfer-panel.ts";
import { readDesktopPass, desktopReport } from "./scripts/studies/desktop-report.ts";
import { coverageDelta } from "./scripts/studies/coverage-delta.ts";

const rows = transferPanel();
const read = (model) => readDesktopPass(process.env.DIR + "/" + model + "-independent.json");
const g = read("gliner"),
  n = read("nym-cache");

for (const [before, after] of [
  [g, n],
  [n, g],
]) {
  const report = desktopReport(rows, before, after);
  if (report.delta.validPairs !== rows.length) throw Error("Incomplete comparison");
  for (const style of ["all", "plain", "block", "target"]) {
    const incidents = new Set(),
      documents = new Set();
    let newWhole = 0,
      covered = 0,
      hidden = 0,
      untouched = 0;
    for (const [i, row] of rows.entries()) {
      if (style !== "all" && !row.id.endsWith("/" + style)) continue;
      const a = before.records[i],
        b = after.records[i];
      for (const j of b.wholeIndexes) {
        if (a.wholeIndexes.includes(j)) continue;
        newWhole++;
        if (a.partialIndexes.includes(j)) continue;
        covered++;
        if (!a.unsafeDocuments) continue;
        if (![...a.wholeIndexes, ...a.partialIndexes].some((k) => k !== j))
          throw Error("Missing other exposure");
        hidden++;
        documents.add(i);
        incidents.add(row.id.split("/")[1]);
        const { start, end } = row.gold[j];
        if (b.ranges.every(([lo, hi]) => hi <= start || end <= lo)) untouched++;
      }
    }
    console.log(
      after.model,
      style,
      newWhole,
      covered,
      hidden,
      documents.size,
      incidents.size,
      untouched,
    );
    if (style === "all" && newWhole !== report.delta.newWhole) throw Error("Total mismatch");
  }
}

for (const pass of [g, n, read("nym-line"), read("nym-visible")]) {
  if (desktopReport(rows, g, pass).delta.validPairs !== rows.length) throw Error("Missing pairs");
  for (const [i, row] of rows.entries()) {
    const { ranges, excess } = pass.records[i];
    const spans = ranges.map(([sourceStart, sourceEnd]) => ({ sourceStart, sourceEnd }));
    const { damaged, visibleDamaged } = coverageDelta(row, [], spans);
    if (damaged !== excess) throw Error("Raw excess mismatch");
    if (damaged !== visibleDamaged) console.log(pass.model, row.id, damaged - visibleDamaged);
  }
}
```

## Before requesting the next panel

The author retains the JSON. The [manifest](blind-manifest.txt) reports
96 pairs in 12 opaque families of eight, 80 person and 69 organization
mentions and 149 corresponding controls. Only the manifest has been
received. Its checks and digest are author-reported. Preserve the actual
family structure. The methods proposal assumed seven historical families
and annotations for aliases and owners that the requested schema lacks.

- Exercise the runner and analysis on old fixtures first. Freeze the
  build, model and adapter versions, policy, salt, renderer, score,
  inclusion rules, audit sample, time budget and output tables in a
  separate commit. Then request the file and verify its raw byte length
  and SHA-256 before parsing. Never replace the December 20 panel.
- Compare shipping GLiNER and Nym trial 147 on raw whole-block styling
  at three positions. This gives 447 rendered positive mentions if the
  manifest checks out. Styling the entire incident keeps gold boundaries
  out of the input. Include plain standalone and matched controls.
  Choose any additional renderings before opening the panel. Keep the
  historical combined styles as a secondary comparison.
- Use the historical trace definition throughout, including connectors
  and Unicode letters and numbers. Record adapter, policy and final
  source ranges. Predeclare the change in the paired gap as primary.
  Report both signs and ties separately. A smaller gap need not change
  the winner. Report counts for the fixed panel, equal-incident weights
  and every single-family omission. Keep each incident's variants
  together. One synthetic authoring run cannot establish traffic rates.
- Verify every replay against its worker and compare an uninstrumented
  sample covering every family. Record missing cells and fallback.
  Withhold a ranking on incomplete or mismatched runs. Never tune on
  these cases or substitute new cases after seeing outcomes.
- Count both directions of the hidden regression above and verify
  the exported characters. Freeze eligible single additions before
  checking effects. Separate partial overlap from disjoint additions,
  track loss on other mentions and include no-op and restoration checks.
  Report zero opportunities separately from zero observed failures.
  Owner accuracy and observer knowledge require separate ground truth.
