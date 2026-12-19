# ADR-0004 · Resolving conflicting matches

Accepted.

## Decision

Prefer redaction when a strong match conflicts with a field name. A valid
PESEL in `id` must change. A phone-like group of digits in `trace_id` can
stay because the phone check establishes only plausibility.

The [resolver](../../src/core/detect/resolve.ts) applies these priorities.
The two preservation tiers protect ranges during filtering. They don't
produce replacements.

| Tier | Rule            | Example                                            |
| ---: | --------------- | -------------------------------------------------- |
|  500 | `PRESERVE_FAKE` | A generated address in a documentation IP range    |
|  400 | `VALIDATED`     | A PESEL that passes date and checksum checks       |
|  350 | `PRESERVE_RULE` | An ID-shaped value under a database key            |
|  300 | `STRUCTURAL`    | A pattern match, including a `heuristic` validator |
|  200 | `KEY_CONTEXT`   | A value under `full_name`                          |
|  100 | `SEMANTIC`      | A person identified in a log message               |

A validator that only checks length, layout or a weak checksum must set
`heuristic: true`. Otherwise it overrides deliberate preservation. A single
confidence score across rules and model predictions would obscure this distinction.

## Filtering and merging

[Model filters](../../src/core/detect/semanticNoise.ts) trim syntax, split
predictions at cell boundaries and reject likely field names, timestamps and
[program text](../../src/core/detect/codeNoise.ts). A multi-word speaker before
a colon and whitespace can survive the field-name filter at 0.85 or above,
or at the normal person cutoff after a chat clock. An exact keyed value gives
a repeated model prediction its type.

The resolver protects recognized fakes and values explicitly kept by the user
before merging. It subtracts just the protected interval so a name beside a
protected IP can still change. For a `.example` mailbox whose local part matches
a detected person, the domain must also follow the generated two-part convention
to qualify for protection.

Overlapping matches of one type normally merge. Fragments of a person,
organization or address can also join across up to six characters of spaces,
digits or selected punctuation. A validated match keeps its own bounds so
`(old)` after a PESEL survives. A further run of four digits outside those
bounds can indicate another number, so the wider match stays in consideration.
[Isolated prediction cutoffs](0001-pii-detection.md) apply after merging.

## Choosing the ranges to replace

[Preserve rules](../../src/core/preserve.ts) can require both a matching key
and a matching value. Grouped numeric IDs get this protection only under
`order_id` and `trace_id`. Session, patient and device IDs are among the
exceptions to the general database ID rule.

Remaining candidates compete by descending tier, then longer range, detector
declaration order and earlier start. A lower-ranked span keeps each uncovered
part containing a letter or digit. Dropping the whole span could expose text
on either side of a shorter match. Sorted [range sets](../../src/core/detect/ranges.ts)
avoid rescanning every protected interval for every candidate.

## Repeats and manual choices

The resolver looks for repeats of names, logins, companies, addresses, dotted
hosts and sufficiently long identifiers or numeric values. It fills uncovered
ranges and respects preservation. [Name matching](../../src/core/detect/names.ts)
allows case and horizontal spacing changes in full names, retaining accents
and line boundaries. [Variants](../../src/core/detect/variants.ts) cover forms
such as `nowak_anna.pdf` and phone numbers with different separators. Common
words and weak lowercase predictions need extra care because one wrong match
could otherwise spread throughout a document.

After gap filling, a [repeated display name](../../src/core/detect/declaredNames.ts)
from an explicit person field can replace a sequence of person, organization
or address fragments. Both outer edges must already match. Only spaces,
tabs or combining marks can separate fragments. The resolver leaves
validated, structural and keyed detections intact. A conflicting company
declaration or a following legal form blocks this reconciliation. A model
prediction alone can still refer to a different entity with the same spelling.

`applySelections` runs last. **Redact all matches** overrides preservation at
every literal occurrence, including substrings. The session removes conflicting
keep choices when the user makes a selection. The engine reports suspicious
unclaimed values for [review before export](../architecture.md#what-can-be-exported-or-stored).
