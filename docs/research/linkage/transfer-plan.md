# Does the joint-directory result transfer to different names and formats?

After all initial roster results, on December 25. This is a separate
experiment using the same research code and author. No tuning. Freeze
the design before running the worker. Use Node 24.18.0 on voidray.

Take the first 1,024 of the 1,095 [synthetic surnames](../../../scripts/studies/help-sample.ts)
in digest order with the prefix "transfer". There are no exact surname
overlaps with the 216 authored names. Attach the first 1,024 distinct
English given names in digest order with the prefix "given" for a
second full-name condition. These lists deliberately come from the
generator family. Neither describes general use. Keep the assigned
actors in order in 32 disjoint groups of 32. Use the existing eight
research salts with "/transfer" appended. Never select on a match.

Scrub the public directory separately, together and together in reverse
order. Use the original full_name and last_name cards. Produce a private
query for each actor in five formats using JSON.stringify, util.inspect,
console.table, Error.toString and URLSearchParams. Preserve the same
operator and activity. Read all released queries without a template.
For the form, also compare against a reader who parses the released
form with URLSearchParams and searches the operator field alone. Distinguish
a missing or ambiguous field. Do not repair other formats. Treat this
as a different reader on the same form.

For each query give the reader the corresponding group, then the
next group cyclically as an absent control. A candidate is selected
only if it is the unique public display found between word boundaries.
Use the same field parser and abstention rules as the open roster.
Compare coverage, correct selections, wrong selections and abstentions
on all cases and after requiring full private and public coverage in
all three presentations. Count affected queries, distinct pairs and
groups. Keep positives and absent controls separate. Estimate no
membership prior. Count salts and formatting repetitions as sensitivity
checks, not new independent people.

The primary question concerns covered short forms with the actor on
the list and a raw reader. Does joining the directory convert
abstentions to both right and wrong answers? Compare the two counts
and identify any other changes. Check whether both directions appear
on at least two salts and in at least two non-form formats. Report
the full-name control even if it also changes. Use salt 0 first.
One new format can be affected by repeated literal text instead of
the identity. Distinguish whether a collision between the actors'
isolated directory displays accounts for each changed decision.
