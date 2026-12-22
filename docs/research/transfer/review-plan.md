# Would a preview of other releases be useful?

Exploratory follow-up, December 22. We know the outcomes on 347
selected labels and on 103 Edition 2 technical corrections. Do not
fit a threshold to them. Test the cost of showing other changes, with
no access to labels during selection of the changes to show.

Use only source ranges from the before and after results for one
unchanged input. Mark an old replacement for review if any letter
or number it covered is no longer covered. Exclude all old replacements
whose complete source text is the selected string. List those separately
as direct matches, including the selected occurrence. Case, spaces,
punctuation and controls are significant. Count ranges, not strings.
As a simpler comparator flag every old replacement outside that exact
group whose range, type or fake differs in the new output. Keep both
definitions fixed. Neither proposal automatically edits text.

1. Check the existing 347 trials. Count affected requests and ranges,
   requests by spelling, and how many newly uncovered reference
   positions the additional ranges explain. Explicitly report exact
   matches separately. Inspect unrelated cases for noise.
2. On Edition 2, run every distinct replacement string once per clean
   or positive document in each of the five views. Report burdens on
   clean documents, where any extra notice concerns nonsensitive text.
   On positive documents, split out the existing technical subset,
   strings with any selected edit overlapping a sensitive annotation
   (including ambiguous marks), and the rest. Never treat the second
   group as confirmed false positives. Check for additional losses on
   unambiguous sensitive positions outside the direct group.
3. Independently validate the range calculations against before/after
   masks at each identifying position. Hand-check examples of unexpected
   changes. Compare affected source counts as well as action counts.

A coverage change under a different old replacement is exactly what
the first definition seeks. Finding every such change checks the
implementation. It does not show detection of previously unmarked
secrets, the value of the notice to people, or acceptable review cost.
No shipping change.
