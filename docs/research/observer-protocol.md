# Observer test on eight new programs

December 21. Freeze the [English messages](../../scripts/studies/observer-messages.json)
and rules before scoring. The programs supplied the wording. We chose the
lines for a collision with a possible surname. This deliberately enriched
test estimates neither surname frequencies nor the chance of identifying
a person. No Git or Node messages from the earlier study are included.

## Reconstructing the messages

Use the C locale and trim the line ends. The first four messages have
two recorded arguments apiece. Replace the single placeholder with one
argument. For awk use the first error from printing a negative field
number, for head pass an invalid line count to -n, for Ruby fetch a
missing symbol from an empty hash and for Python supply excess arguments
to struct.pack with format x. The four fixed lines come from make --help,
curl --help all, unzip -h and gzip --help. Keep these captured versions
even when local tool versions change.

## Trial design

For each line, declare the name in full_name with given name Nina or
Oscar, before or after the diagnostic. Cross the matching surname with
the surname four programs further along the list (wrap around). Each
assignment has an equally likely other choice. Run both assignments,
using the same two choices sorted alphabetically. Repeat with the
default salt and observer-2. Keep salts separate. Use rules alone and
the local single-thread desktop and demo WASM adapters. Reuse identical
ordered proposals across salts. No threshold fitting or selection.

The observer receives only the exported program line and candidate
surnames. A full-information observer additionally knows the exact
original line. The primary observer knows the template but no argument.
Check each candidate in invariant text using case-insensitive ASCII
word tokens. Require exactly one candidate present there. If that
candidate disappears entirely, guess it. Otherwise guess the other.
Abstain on ambiguous templates. A third observer without the template
guesses the absent candidate if exactly one candidate appears in the
export and otherwise abstains. Compare with always guessing the fixed
word (half correct by design). This is a closed two-choice task.

The primary endpoint is correct guesses over all assignments on the
four variable programs at default salt with the desktop adapter. Also
report correct guesses with a fully replaced private name, guesses on
the nonmatching surname wrongly attributed to the fixed word, abstentions
and each program separately. Report the other arms as checks. A score
of half or less gives no advantage over the fixed guess. A positive
result supports only this observer and candidate distribution. The
argument choices never contain either candidate. The fixed messages
provide no distinction between full and template knowledge.

As a negative control restore the original program line while keeping
the private field scrubbed. The observer never sees the generated name,
so replacing that entire field with an unrelated value must leave its
decision unchanged. Separately substitute a genuine reference line
("Please ask SURNAME about this.") and measure whether its surrogate
agrees with the final token of the replaced name. Deduplicate identical
inputs within each arm. The line restoration control assumes perfect
knowledge of technical text and cannot be deployed as a general fix.
