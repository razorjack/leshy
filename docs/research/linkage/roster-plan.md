# What if the operator is missing from the roster?

25 December 2026. A follow-up after the initial pairs, including one
observed accidental equality. Freeze before this capture. The names
and templates are reused. This is a mechanism test on synthetic data.

Take the first 128 authored actors by ascending hex digest of the full
name (the repository digest function). Skip repeated NFC lowercased
final words. Cross every actor with all 72 follow-up templates. In each
world a recipient has a directory of known operators, each with a
separately scrubbed public card. The private follow-up is scrubbed on
its own. This is deliberately strong background information. There are
no contextual clues to the operator in the template assignment.

Compare full_name="Full Name" with the full follow-up, last_name="Name"
with the shortened follow-up and the final displayed word from the full
card with the shortened follow-up. Read fields as in the main experiment.
Return a name only on a unique match. Abstain on any unreadable field
in the query or sampled directory. Hold the follow-up fixed and rotate
only the public salt as in the main study. Use all eight salts, salt
zero first. Use the same grouped Electron protocol as the paste study.

For each query average over **all** uniformly sampled directories with
1, 4, 16, 32 or 64 entries, without replacement. Separately require the
operator to be present or absent. Use combinations of matching and
nonmatching cards, checked against explicit enumeration on small lists.
Report correct and incorrect selections with the operator present,
incorrect selections with the operator absent and abstentions. Report
distinct pairs behind false matches. A fixed guess on a randomly
ordered list succeeds with probability 1/k when present and fails
whenever absent. A reader who always abstains makes no wrong links.

Report all cases, then restrict the pool to actors with covered public
cards in both policies and queries with every letter and digit covered.
Repeat requiring an exact person edit on each. Report eligibility and
keep unreadable cases in each denominator. Skip sizes that cannot be
drawn. Summarize the fraction of correct selections if the operator
is on the list in 1%, 10% or 50% of queries, holding the conditional
experiments fixed. These are hypothetical priors. An empty set of
selections has undefined precision. Averaging over possible directories
does not increase the number of independent names or templates.

## If the private format is unfamiliar

Added before running the directory capture. Use the same public cards.
Without the private template, search anywhere in the released private
line for each candidate value, bounded on both sides by the edge of
the line or a character other than a Unicode letter, mark or number.
Compare trimmed NFC lowercased values, preserving interior punctuation
and spaces. Still abstain on multiple candidates or a damaged directory.
Search for the value even if the private line no longer parses.

As a diagnostic, remove the private slot from that same output, including
any whole edit overlapping it. Search the remaining left and right pieces
separately. This control uses annotations to create the test input, and
has no way to match across the removed slot. Any selection it makes
comes from the surrounding text, including incidental replacements.
A boundary can appear where text was removed. Count these controls
separately. Neither reader has access to a salt, source text or labels.
