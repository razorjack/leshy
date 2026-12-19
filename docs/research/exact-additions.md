# Can adding one exact prediction expose another value?

## Protocol before evaluation

Freeze Leshy at `61f546e`. Start with decoded predictions from the two
shipping models in WebAssembly and with an empty set for rules-only
resolution. An intervention supplies exactly one annotated person,
organization or address, with its correct type, exact UTF-16 boundaries
and score 1. Append it after decoding, before the resolver. Leave
every other prediction in place. If the detector already supplied the
same type and span, leave that occurrence out of the intervention
and count it. Do not combine interventions on the same row.

### Populations

Use existing synthetic regression suites. Report the mixed development
and validation panels separately. Then test the previously studied
transfer, context, distance, echo, diagnostic, canonical representation,
terminal, service-pair, business, declaration, qualification and
heading panels. Use the development version wherever a pair exists.
Use only fully annotated cases. Keep the campaign holdout out of the
experiment. These panels reuse people and templates. They can identify
mechanisms but do not estimate how often a failure occurs in production.

### Comparisons

Separate insertions that are disjoint from **every** existing prediction
from ones with any overlap. In the first group the new raw mask strictly
adds correct coverage without affecting any unmarked position. In the
second, an existing prediction can already cover the entire value under
another type or with different boundaries. Separate these from partial
overlap. The empty baseline always belongs to the disjoint group.

Compare the source positions of final replacements, including all
previously covered marks. Count insertions that uncover any marked unit,
any letter or digit, and any formerly fully covered occurrence left
entirely unmasked. Distinguish the targeted mark from other marks,
including those on a different line. Count gains, newly touched
unmarked text, document-level changes in safety, full coverage of
the targeted mark after insertion and unchanged outputs. A gain in
one place cannot cancel a loss elsewhere. Count affected documents
separately. Check integrity and restore the old predictions on every
loss to verify the original result. Retain corpus, prediction, baseline,
intervention and loss digests.

The primary question is whether a disjoint insertion can uncover a
letter or digit in a separate mark on another line. A complete lack
of such cases is informative. Report local effects and interference
from overlapping predictions separately. If a counterexample exists,
test whether the failure survives without unrelated predictions and
whether changing the score or insertion order matters. Inspect examples
only in development. Keep the engine fixed for the full comparison.
