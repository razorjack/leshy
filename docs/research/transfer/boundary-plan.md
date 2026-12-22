# Does Keep restore what was selected?

Follow-up after inspecting [the preview requests](review-public.csv)
on December 22. Sixteen requests had identical full result hashes before
and after Keep. Both Text and Table reproduced the unchanged output.
The [earlier separator experiment](../separator-validation/README.md)
saw this problem in a rejected prototype. Here the released engine
produced it.

For all 1,333 selections, count *any* surviving replacement on the
source ranges of the old exact group. Include whitespace and punctuation.
Separate full restoration, partial restoration and no restoration.
For the original run record whether the selection matches a candidate
at the same position before protection, after merging and at repeat
discovery. Verify original and Keep hashes with tracing active.

Then place the old ranges into the protected regions before merging on
a replay of the actual Keep action. Do not remove any earlier protection.
Only test this on unchanged input. Separately, with Keep off, suppress
the original grouped final ranges before generating replacements.
For both, count surviving replacements on those ranges, changed
ranges, types or fakes elsewhere, and losses on sensitive letters
outside the selected ranges. Include the 347 collision actions as
a separate check of both replays. Do not treat either intervention
as safe for arbitrary selections or changed documents. Do not change
the product.
