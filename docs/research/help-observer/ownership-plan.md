# Do both occurrences receive the same surname?

Exploratory extension on December 22. In the [genuine references](repeat.csv)
from the help experiment, Nym Small often covered both mentions but
generated a different surname on the second one. Test whether this
persists on a new sample and distinguish missing links from variation
in the spelling of an assigned pseudonym. The earlier totals were
known when designing this experiment.

Use the first 64 surnames by digest with prefix `owner-22` in the
frozen Faker dictionary, excluding all nine help words and the chosen
decoys. Alternate given names Lina and Patrick. Place a `full_name`
declaration before or after a separate one-line reference. Keep the
two lines in the same paragraph. Use five contexts:

- Please ask {surname} about this.
- {surname}, can you reproduce this?
- Can {surname} retry the upload?
- I heard back from {surname} yesterday.
- [09:14] {surname}: trying again

Pair each with the surname 32 places further along the list, a different
person who has no declaration. There are 640 linked cases and 640
distinct-person controls. The latter should be covered without a link.
This design does not cover two people who share a surname.

Hold GLiNER X-Small and Nym Small WebAssembly predictions fixed.
Use default desktop policies and the default salt. Check both source
ranges, exact boundaries, explicit owner and part at generation, and
literal surname agreement in the export. Report outcomes per context.
A link requires a person span exactly at the reference, with the
declared full name as owner and part last. Count coverage even with a
different type or fragmented span. Separate newly linked controls from
new exposures. Inspect type differences before attributing a missing
link to a conflict between predictions.

As a diagnostic, delete only the adapter predictions overlapping the
standalone surname before applying each model's policy. Keep the
declaration and all other predictions. Restore the original and require
identical results. Report links gained and lost and newly uncovered
positions. If independent predictions obscure a useful reference,
deleting them should restore some links. This test assumes an oracle
for the reference. It is not a proposed product rule.
