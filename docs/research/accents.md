# Can one pass repair names split at accents?

## Protocol before evaluation

The [second-pass study](second-pass.md) found cases where NFC input
helped desktop inference complete a name. In one synthetic example,
the original resolved spans covered only parts of both words in
`Māra Kalniņa` written with separate combining marks. A second pass
also extended partial false alarms on translated messages. Test
whether a single pass can complete a word using evidence on both
sides of a gap. Check a second source of evidence separately, a
complete declaration elsewhere in the input.

Freeze the [fixtures](../../scripts/studies/accents.ts) and starting
engine at `0dcb17b` before editing the resolver. Each pool contains
16 names, 16 status labels and 16 action continuations. Cross twelve
layouts, three capitalization styles, two Unicode normalization
forms and four roles. The first role marks the name, the second leaves
the status unmarked and the third marks only the first word of a name
followed by an action. The fourth repeats the name in a later field in
the other normalization form. The later field keeps the original case.
Compare both coverage and whether the same fake appears at both sites.

Use development for candidate selection. Both pools are visible to
the implementer. The transfer pool checks different vocabulary under
the same construction. Use the fixed WebAssembly configurations and
rules alone. Record digests of inputs, predictions and outputs. Report
number of distinct inputs and affected names, changes to partial and
whole misses, lost or gained source offsets, damage to action words
and to already flagged status labels. Report rejected candidates.
Count even one newly masked unmarked unit or one newly exposed marked
unit as a failure. Verify explicit keeps and selections. Check earlier
panels, including the 4,389 examples used for the NFC experiment.

These are deliberately difficult synthetic contrasts. A translated
phrase may sound unnatural, and position alone need not disambiguate
a name from a label. A result here cannot estimate language coverage,
natural error rates or the effect of normalization in isolation.

## Heading follow-up before editing the resolver

With rules alone the development panel missed all 96 name repeats in
the banner layout. Removing the closing equals signs from one example
restored full coverage. The repeat filter rejects text before assignment
operators and can interpret heading decorations as assignments.

The [heading controls](../../scripts/studies/banners.ts) compare a full
name with a technical phrase sharing only its last word. A third arm
puts the full name in key or comparison position. Each arm crosses
twelve names, six layouts, three cases and both orders of the
declaration. Include underlined headings because the original predicate
can skip line breaks before testing for an equals sign. Keep all
assignment and shared-word control outputs unchanged. Measure fully
coincident name and technical readings separately if they occur.
The fixture is a development check written after seeing the banner
error. The paired readings depend on the intended roles in the fixture.
