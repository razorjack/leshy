# When the resolver joins separate fields

## Protocol before evaluation

In the [accent study](accents.md#results) desktop WebAssembly replaced
three whole ticket lines, including both slashes. In one case the model
returned a separate address prediction for each of the three cells.
Joining across the spaces and slashes produced a single address fake.
At least one component was below the isolated address cutoff in two
of the three cases. Splitting before that cutoff can expose a field.

Freeze the engine at `8efce69` and use the same two vocabulary pools
as the earlier study. Each [pool](../../scripts/studies/separators.ts)
has 1,152 base records. Cross 16 items, six layouts, three cases and
four readings. Mark a person in the middle, only their first name
before an action, all three people, or nothing on a technical line.
Render each with slash, pipe, hyphen, middle dot and greater-than sign.
Change both delimiters together. All other UTF-16 positions are fixed.
The people layout varies the two surrounding names with layout index.
The development pool shares 144 inputs with the earlier experiment.
Another 192 examples per pool mark a single address encompassing both
slashes. These are adverse controls for a change that always splits.

### Separating two effects

For each pipeline use the shipping WebAssembly runtime in Node. Compare
each alternative with the pipe. Score untouched, partially covered
and wholly covered marks, technical alarms, masks touching a separator,
and documents with every position replaced. Separate actual predictions
from the final replacements. For each pair, swap decoded predictions
in both directions. Rebuild the text of every predicted span against
the receiving document. No span moves.

Use identical masks as the endpoint. Compare the entire record, then
exclude the six delimiter and padding positions. Count decisions where
the model changed and the output did not, the reverse, and changes in
both. For a changed output, ask whether changing only the text passed
to the resolver reproduces the new mask with the original predictions.
Ask the symmetric question about changing predictions only. Separate
cases where either intervention suffices, only one suffices, or both
are needed. Count cancellations when the two actual masks agree but
one of the crossed masks differs. These are deterministic interventions
on synthetic examples, not estimates of general model accuracy.

### Candidate criteria

Compare splitting before the weak-span check with repairing boundaries
after acceptance. Check whether a stronger neighbor carried the only
evidence for a weaker cell. Record separator-only repairs separately
from surviving identifiers and restored technical words. Reject any
loss of marked coverage, including positions in the address controls,
or any new masking of technical text. Require evidence beyond the three
original ticket lines. Keep numerical settings fixed and record
negative results. The intended grouping of an ambiguous address is a
fixture choice.

### Additional test before adopting the list change

On development, splitting only semantic person spans still cut into
demo addresses. A stricter variant requires at least three complete,
separately predicted names. Before accepting it, check what happens
when three plausible people form a _single_ business or street name.
The [additional controls](../../scripts/studies/list-controls.ts) mark
the entire compound value including its punctuation. Cross 16 triples
with three separators and six contexts, 288 per pool. This is a
deliberately adverse reading. A partnership can also be interpreted
as a list of partners. Keep this interpretation fixed for scoring.

## Results

The desktop pipeline masked every position in 682 transfer lists
out of 1,440. Each line contained three people and two delimiters.
Leshy now gives each person a separate replacement in 679 of those
lines. The other three remain merged. On demo the corresponding counts
are 300 and 296. This changes [which names receive their own
mapping](../adr/0002-consistency-derivation.md#lists-of-separately-predicted-people).
The original ticket failure is still open. The rule deliberately leaves
address predictions alone.

### Why the separator changed the result

On desktop transfer, changing two pipes to slashes changed the decoded
mask on 483 of 1,152 records. The final mask changed on 482. Only 211
records changed at both stages. A difference of one in the totals hides
272 cases where the resolver suppressed a difference and 271 cases
where it introduced one. A raw mask ignores labels, scores and internal
boundaries, so the latter count alone cannot identify the cause.

[Swapping predictions](separator-swaps.csv) separated the effects.
Of 482 final changes, changing the text alone reproduced 206, changing
the predictions alone reproduced 221, and 55 required both. Neither
intervention alone reproduced the other's successes. A further 21
pairs had identical final masks but differed in at least one crossed
condition. Here and below a change means a different set of covered
UTF-16 positions, even if all the identities stayed covered.

Excluding both separators and their four padding spaces left 251
changes. Of those, 245 required only the predictions, one only the
text, four could use either and one required both. On demo there were
182 changes away from the separators. The predictions alone reproduced
181, including one where either change worked. For the greater-than
sign on desktop, all 191 changes could be reproduced using only the
predictions. Treating every changed mask as a change in the model's
interpretation would give a misleading comparison across delimiters.

### What the candidates lost

- Preventing early joins between separate semantic predictions across
  repeated spaced punctuation exposed 27 marked units in four desktop
  development records and 43 in four demo records. In
  `Ticket 77 - iñaki león - closed`, the weak address predictions on
  the ticket and name disappeared. Only `closed` remained replaced.
- Splitting accepted semantic spans at independently predicted edges
  kept all the marked letters covered. It uncovered 276 units inside
  48 desktop addresses and 45 inside 15 demo addresses. These were
  spaces and slashes. The 48 include one already incomplete desktop
  address. Twelve demo addresses still lost coverage when we restricted
  the split to predictions classified as people.
- Requiring three individually predicted display names protected these
  addresses. The [additional controls](list-controls.csv) revealed a
  separate problem. On transfer, 72 desktop and 42 demo compound values
  lost both delimiters. All the letters were still covered. The
  stricter standalone-line rule left every compound output unchanged.

### Accepted scope

The [implementation](../../src/core/detect/nameLists.ts) at `61f546e`
runs after resolution. It requires a whole line with at least three
separate multiword person predictions and repeated spaced slashes,
hyphens or middle dots. No prediction can touch a delimiter. A preceding
assignment ending in a colon or equals sign blocks the split. Single
business names on their own line can still look like lists, and true
lists under a field label can remain merged. Neither reading can be
settled from ambiguous punctuation alone.

| Pool and pipeline   | Whole-line masks on lists, before → after | Exact person spans on lists, before → after |
| ------------------- | ----------------------------------------: | ------------------------------------------: |
| Development desktop |                                   650 → 0 |                               2,181 → 4,131 |
| Development demo    |                                   236 → 4 |                               2,147 → 2,843 |
| Transfer desktop    |                                   682 → 3 |                               2,154 → 4,191 |
| Transfer demo       |                                   300 → 4 |                               2,481 → 3,369 |

Each row covers 1,440 list lines with 4,320 marked names. Every
changed output gained exactly three exact spans and restored six
unmarked positions. No marked unit changed coverage. The remaining
incomplete names therefore stayed incomplete. The other readings,
including clean alarms, had identical outputs. Across the 55 older
suites, only 146 rows per backend contained the same spaced separator
at least twice. No result on those rows changed. This screen tests
regressions and provides little evidence of demand for the feature.

### Reproduction

Run at `61f546e` with the old core and configuration archived at
`8efce69` and the new ones at `61f546e` as in the
[company-field comparison](bare-lines.md#reproduction). For the
[original masks](separator-masks.csv) and crossed predictions run
the following with the old core and the study scripts from `61f546e`.

```sh
node scripts/studies/separator-study.ts wasm transfer
```

Repeat with `demo-wasm` and both `development` and `transfer`. The
`wholeLine` column includes all-masked clean records. The scorer flags
a `blanket` only when there is a mark and excess masking. For the
[paired trials](separator-trials.csv), use the paired runner from
`61f546e` on `separators`, `separators-transfer`, `list-controls` and
`list-controls-transfer`. Compare corpus, prediction and output digests
and paired changes. Count exact matches by equality of both source
boundaries. `divider` in the trials counts separator characters covered
and `joined` counts records with any such character covered. In the
mask file `divider` counts records. The `standalone` variant is the
committed version. The other variants are discarded trials described
above. We evaluated the unguarded list variant on both pools before
restricting the change to whole lines. These are development and
regression measurements, with shared machine load.
