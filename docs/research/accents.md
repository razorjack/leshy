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

## Results

A repeat could lose coverage because the next line began with equals
signs. A second error survived complete coverage. Different fragments
of a single name received unrelated pseudonyms. Neither fix needed a
second inference.

Each pool has 4,608 distinct inputs. The following counts are for the
1,152 inputs per pool with a full declaration. A pair agrees when both
occurrences have exact replacement boundaries and the two fakes match
after lowercasing. The first occurrence varies in case. The declaration
always retains the original case.

| Pipeline and pool    | Initial agreement | With headings | With both fixes | Incomplete first occurrence, initial to final |
| -------------------- | ----------------: | ------------: | --------------: | --------------------------------------------: |
| Rules, development   |             1,056 |         1,152 |           1,152 |                                       96 to 0 |
| Desktop, development |               767 |           839 |           1,152 |                                       90 to 0 |
| Demo, development    |               960 |         1,050 |           1,116 |                                      106 to 0 |
| Rules, transfer      |             1,034 |         1,128 |           1,128 |                                     116 to 22 |
| Desktop, transfer    |               783 |           859 |           1,128 |                                       98 to 9 |
| Demo, transfer       |               960 |         1,046 |           1,090 |                                     118 to 20 |

The [paired measurements](accents.csv) also report strict equality,
including case. Desktop transfer rose from 265 to 384 strictly identical
pairs. All 16 names in each pool had at least one changed output on
each pipeline. The final results reproduced with a second salt. No
paired input lost a marked offset, gained an unmarked one or lost a
previously agreeing pair. None of the three roles without a declaration
changed. Three desktop development inputs already had every character
replaced, including the surrounding ticket text. Count these as failures
of fidelity even though every marked character was covered.

### Two distinct mechanisms

The [banner tests](banners.csv) isolate an assignment filter. It saw
the equals signs after a name and rejected the repeat. Recognizing
framed and underlined names in `cb77bb7` completed all 432 names per
pipeline. Both sets of 432 controls, technical phrases sharing a word
and full names used as keys or operands, retained their previous output.
A heading with another plausible meaning for the entire name remains
ambiguous.

After the heading change, 39 desktop and 37 demo banner pairs still
failed the agreement check. The model could cover one part of a name
and leave the rest for gap filling, or cover it as an organization or
address. On the larger development pool, joining only person fragments
reached 1,008 desktop pairs. Requiring an eligible repeat from a person
field and allowing all three types within its exact boundaries reached
1,152. All 432 banner pairs agreed on both models. The
[resolver](../../src/core/detect/declaredNames.ts) leaves a conflicting
keyed business or following legal form alone. This is a choice about
which identity to use. It can still conflate a namesake with the person
in the field.

All 24 remaining desktop transfer disagreements involved one name,
`Günther Weiß`. The uppercase spelling `GÜNTHER WEISS` loses a
distinction preserved by normalization and lowercasing. A real person
named Weiss could occur in the same record as Weiß. Treating the two
as equivalent would require a separate test. On demo, 32 of 36
development disagreements occurred in the alert layout and four in
the console layout. A prediction extending into a warning symbol
cannot be replaced safely with a narrower name.

### Reproduction

Use the [paired runner](../../scripts/studies/paired.ts) at `56cee02`
with `src/core` and `leshy.config.ts` archived from `0dcb17b` and
`56cee02` into separate directories under the repository. Substitute
`cb77bb7` as the candidate for the headings column. Use `rules`,
`wasm` and `demo-wasm` with `accents`, `accents-transfer`,
`banner-person`, `banner-technical` and `banner-key`. For example,

```sh
node scripts/studies/paired.ts wasm accents-transfer .benchmark/before .benchmark/after
```

The [accent scorer](../../scripts/studies/accent-score.ts) counts
incomplete first occurrences and whole misses at the first site.
Banner rows count inputs with any incomplete or wholly missed mark.
For the banner agreement check, require one exact span per marked
site and compare the lowercase fakes. Salt 1 sets the resolved config
salt to `second-identity-check` in both engines. The person-only trial
was a discarded development variant. Both WebAssembly outputs stayed
unchanged on all 4,389 original inputs of the earlier
[NFC study](second-pass.md). These pools check specific mechanisms
with known templates. They provide no estimate of name frequency or
cross-language generalization.
