# Does the spelling of a style command matter?

December 22, 2026 on voidray. Plan before the new runs, prompted by
the opposite [transfer results](budgets/README.md#transfer-to-the-public-benchmark)
on individually highlighted values. This is a retrospective diagnostic
on familiar examples. No fitting or change to the app.

Use the 192 development pairs and 96 Edition 2 pairs with individually
highlighted insertions. Preserve the existing choice of which values
to highlight in each panel. Replace each opening SGR command with the
same command throughout that document. Keep reset commands unchanged.
Compare bold magenta `1;35` with `35;1`. The two independent attributes,
source length, visible string and offsets of every annotation stay the
same. The order and proximity of the digits to a value change. Check
the analogous pair for cyan (`1;36`, `36;1`). Use red and green as
additional checks (`1;31`, `31;1`, `1;32`, `32;1`). Also compare the
short magenta and cyan commands (`35`, `36`) as a different-color
control and to recover the original development setting. Verify the
original Edition 2 and development results before interpreting changes.

Primary outcome is the number of unambiguous mentions whose final
coverage mask changes for the magenta swap at default settings. Count
identifying letters and numbers. Report the two panels separately.
Track both directions of whole misses, partial changes, clean-control
alarms, and edits to style commands. Report affected incident pairs
as well as repeated mentions. Repeat for aligned GLiNER and frozen
per-label cutoffs, and separate people, organizations and addresses.
Use the same WebAssembly adapters as the budget study. Compare both
orders at fixed decoded predictions to isolate the effect of reading a
different command in the downstream pipeline. Check model token lengths
before inferring any effect beyond input size.

A change within these pairs would rule out different visible text or
different source offsets as necessary explanations. It could not tell
us how often the effect occurs on user data. If command choice reverses
the per-label ordering within a panel, the cross-panel reversal may
depend on formatting. If the ordering follows the panel across commands,
the spelling alone is insufficient to explain it. Other panel
differences include the distribution of roles, authors, layouts,
and which technical terms receive styling.
