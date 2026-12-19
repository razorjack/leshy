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
