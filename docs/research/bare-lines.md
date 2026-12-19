# When does a multiword field end?

## Protocol before editing value extension

After the [multiline rescan](empty-lines.md), rules still covered
only part of two unquoted field values in each pool. The colon and
equals forms have different stopping rules. Test the value boundary
separately from finding the field.

Each [pool](../../scripts/studies/bare-lines.ts) contains eight
organizations, eight addresses and eight street names. Each value
appears in three capitalization styles. Cross seven unquoted layouts
with five readings. A quoted whole value provides a reference.
Remove duplicates from case changes on a leading number. This gives
2,536 distinct documents per pool. Both pools share templates and
are visible during development. The second changes names, address
conventions, some company suffixes, the business key and status text.

Mark the whole value alone, the whole value followed by a comment,
and the whole value followed by a status. In two other readings,
mark only the first token before a status or a second assignment.
The intended split is sometimes impossible to infer. In particular
a title-cased status followed by a number can resemble an address.
Use the shorter readings to test extension beyond the intended
value. Include the already masked part of a status in damage counts.

Compare the scanner with a general line-ending rule and a narrower
candidate supported by value shape. Check rules and both shipping
WebAssembly configurations in Node. Report exact boundaries, whole
and partial misses, newly covered offsets, new or extended damage,
and changes per field type and reading. Never trade away an existing
marked offset. Reject candidates that cover new technical words in
this panel. Check the original empty-field cases and the earlier
regression suites before retaining an engine change. Keep the existing
country pack and detector switches.

## Repeat check before scoring the follow-up

With rules, extending the company field in `company=Juniper Orchard LLC`
caused a later `Juniper` to remain visible. Add a check where a
reference to the first word is intentional. Cross all 16 companies
with a short, uppercase or full mention, four message layouts and
both orders. Score both occurrences. Check exact pseudonym agreement
on the full mention separately. Partial names can refer to unrelated
entities in practice. These inputs deliberately require linkage by
coverage and cannot measure whether a short form is a good identifier.

## Results

A better local boundary can lose coverage elsewhere. On the input
below, rules alone originally replaced both instances of `Juniper`.
Extending the company field before resolving repeats masked the full
company but left the second line untouched.

```text
company=Juniper Orchard LLC
Juniper
```

The [accepted change](../../src/core/detect/completeCompanies.ts)
keeps the existing repeat evidence and completes the full name at
the end of resolution. It needs a recognized company field, a
distinctive legal form and a field boundary. It can also complete
an exact copy that already starts with a detected organization.
It cannot shorten a crossing detection. Explicit keeps, user
selections and preserved ranges still apply.

| Pipeline and pool    | Incomplete before | Incomplete after | Exact boundaries before | Exact boundaries after | Changed outputs |
| -------------------- | ----------------: | ---------------: | ----------------------: | ---------------------: | --------------: |
| Rules, development   |             1,185 |            1,035 |                   1,071 |                  1,221 |             150 |
| Desktop, development |               389 |              320 |                   1,426 |                  1,495 |              69 |
| Demo, development    |               403 |              357 |                   1,350 |                  1,405 |              55 |
| Rules, transfer      |             1,155 |            1,095 |                   1,101 |                  1,161 |              60 |
| Desktop, transfer    |               296 |              253 |                   1,405 |                  1,450 |              45 |
| Demo, transfer       |               478 |              448 |                   1,274 |                  1,314 |              40 |

Each row covers 2,536 inputs across all three field types. Changes
concentrated in five of eight businesses in development and two
in transfer, `Copper Field S.r.l.` and `Petal Creek Ltda.`. No
address or street changed. All coverage gains repaired partial misses.
Desktop transfer had 11 fewer documents with identifying characters
left and demo had 30 fewer. Completing a period improves the boundary
without necessarily hiding another identifying character.

The [field results](bare-lines.csv) show no lost marked offsets or
newly masked unmarked offsets under either salt. Literal warnings can
differ between salts. The scorer also checks whether the original
string occurs anywhere in the output, including short house numbers.
The changes in incomplete counts and in documents with identifying
characters left were the same under both salts.

### Rejected alternatives

- Treating equals signs like colon labels through the line ending
  introduced 420 new touched controls with rules, 278 on desktop and
  231 on demo in development. It could absorb a trailing status.
- Requiring numbers at one end of an address and a legal form for
  companies reduced those counts to 85, 33 and 27. In
  `address=Beacon retry 4`, the status also ends with a number.
- Extending only legal company names during key detection removed
  the address error. Desktop gained 100 marked units but also masked
  ten unmarked units. After `Lake House Inc.`, the model's address
  guess on `# Build 12` survived only with the changed field.
- Waiting until resolution and requiring no overlapping detection
  avoided the losses, but left fragments separate. On desktop that
  recovered 39 incomplete fields in development. Allowing contained
  semantic fragments and checking exact repeats recovered 69.

### Counting the cost of a missing short mention

On the [384 follow-up inputs](bare-references.csv), early company
extension gained 3,200 marked units but lost 688 in 120 rules-only
documents. Desktop gained 188 and lost 13 in two documents. Demo
lost seven in one. The final change lost none on all three pipelines.
It preserved coverage of short mentions. Their pseudonyms can differ
from the completed company, since the spelling used for generation
differs. There is no assumption that every abbreviated business name
refers to the same entity.

Of 128 pairs with two full spellings, exact boundaries and equal fakes
increased from 0 to 36 for rules, 77 to 104 for desktop and 92 to 95
for demo. These counts held with a second salt. In the earlier
[empty-assignment panels](empty-lines.md), rules completed another
60 development and 72 transfer fields. Neither WebAssembly output
changed there. Both sets of 384 sensitive continuation outputs stayed
unchanged across all pipelines.

### Reproduction

Run [paired.ts](../../scripts/studies/paired.ts) at `8efce69` with
`src/core` and `leshy.config.ts` archived from `3fd0266` and `8efce69`
under the repository. Use `rules`, `wasm` and `demo-wasm` with
`bare-lines`, `bare-lines-transfer` and `bare-references`. For example,

```sh
node scripts/studies/paired.ts wasm bare-references .benchmark/before .benchmark/after
```

The CSVs use `line`, `shape`, `legal`, `late` and `final` for the
four discarded candidates above and the committed implementation.
The discarded candidates are development measurements. For salt 1
set the resolved salt on both engines to `second-identity-check`.
Count any unmasked gold unit as incomplete. Exact means a single
replacement with both original boundaries, irrespective of detector
type. In the reference file, plain counts concern the mention outside
the assignment. Counts prefixed with `field` concern the company
field. Agreement requires two exact spans and identical replacements.
The paired runner reports source coverage and output digests.
The additional boundary and agreement counts use those same replacement
spans before hashing. The [regression tests](../../tests/company-lines.test.ts)
show the comparison with quoted values.
