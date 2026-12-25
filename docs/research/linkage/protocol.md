# Which links does a recipient need?

25 December 2026, voidray, Desktop 0.9.2 at `a176def`. Synthetic
text only. Accuracy study under shared load. No performance estimates
or product changes. Freeze this plan before scoring. Report nulls,
losses and wrong links even if they weaken the case for scoped names.

## Information and tasks

For each authored layout, construct three separately scrubbed documents.

1. An earlier ticket A has one actor whose identity is publicly known.
2. Ticket B is an unrelated incident. Two different operators X and Y
   perform two actions. A third line records a failure by one operator.
3. C is a follow-up to B by one of the two operators.

Cross both action orders, both failure owners and both follow-up owners.
Each query is balanced and evaluated separately. The observer only gets
the scrubbed text and public line templates, including which slot is
which, never original values, offsets, salt, replacements, labels or
sibling variants. Extract a nonempty value only when the literal template
around it survives. Abstain on malformed records. Compare trimmed NFC
case-folded strings. No approximate matching. The two public candidates
for a match must differ and exactly one must match. Otherwise abstain.

- **Across incidents.** Does the failed actor match A? Call a positive
  link only on equality. Compare matches when A is the same actor,
  a distinct actor with unrelated spelling and a different person with
  the identical full name. In the last condition the bytes are identical
  to a positive. Do not mix this impossibility control with accidental
  collisions. Nonmatches are abstentions. Report hits, false links and
  abstentions separately. A context-only observer abstains. Also report
  the balanced two-choice accuracy if a nonlink means different, against
  the fixed 50% baseline. No estimate of the real prior.
- **Utility.** Which action belongs to the failing operator? Which to
  the follow-up author? Report correct, wrong and abstaining answers
  separately within B and between B and C. With no values a fixed
  first action scores 50%. Score a forced choice by using first on
  abstention. Compare gains and losses on paired layouts.
- **Public bridge.** Suppose a second public record identifies C's
  author. Can a recipient link that person to the failure? Score equality
  between C and the third line in B against the two possible owners.
  This changes background knowledge without changing one byte of output.

Use full names first. Separately change the failure and follow-up
to the final word only, retaining the full action names. In this arm
also compare the last whitespace token of each displayed full name
against the displayed reference. Include different people sharing a
surname and repeat the full-name arm with identical spellings inside B.
Keep these constructed strata separate. Include a decoy with a different
full name for A. Use all combinations in a stratum, counting each A
assignment once per query, without duplicating utility denominators.
Represent every layout equally. Never count salt or order variants
as new independently written incidents.

## Interventions

Use identical gold spans first, then the actual local GLiNER X-Small
worker. In the fixed arm use the production person generator and oracle
ownership for shortened references within an incident. This is an upper
bound on available identity information. Replacements use spelling,
not identity IDs. Compare normal persistent assignment, a separate
namespace per incident (A vs B+C), per document and per occurrence,
persistent opaque tokens and uniform masking. Add incident-scoped
opaque tokens to separate token appearance from scope. Opaque keys
use normalized whole names, including the oracle for surname references.
Treat every uniform mask as carrying no identity information. Repeat
with eight fixed synthetic salts, first salt primary. Preserve exact
input and output for synthetic worked examples. Record the scope of
any simplified collision handling. Compare the same edits before
attributing any differences to the mapping.

For the shipping arm capture fresh Electron results with no fallback.
Check source and output coordinates. Report each task on all trials
and separately on the same trials with every required name fully
covered (all letters and digits). Track literal survival and template
damage separately. Compare the current policy with incident and document
scopes via salt overrides. Do not present other experimental policies
as shipping results. A difference in the detection masks requires
separate reporting. Record how many independently authored layouts
contribute. Freeze the reader and evaluation code before scoring
reserved cases. Label any reused fixtures as such.

## Decision criteria

A scoped policy is interesting if it removes unrelated-ticket links
while keeping genuine within-incident answers at matched coverage.
Check the reverse transitions too. Report the cost when a public
anchor belongs to the same incident. Even perfect equality on exact
spelling is a positive control, not a discovery. Measure whether
structure, missing context, alternate spellings and nonidentity
corrections change the practical trade-off. Keep evidence about edits
to public program wording separate from evidence about equal fakes.
A successful synthetic observer does not establish human behavior,
real-world frequency or an ability to identify arbitrary people.

## Implementation decisions before opening reserved inputs

Three isolated authors each supply 24 layouts following the same slot
contract. Only the separate development layout has been run so far.
Case normalization uses JavaScript NFC, trim and lowercase. A line
with altered prefix or suffix makes its slot unavailable. A missing
line invalidates that document. A mask is always uninformative.
Each layout supplies two operators and one unrelated roster decoy.
Compare the same failure against a known roster match, its byte-identical
namesake alternative and a decoy. When comparing a surname to a full
name take the last token of the displayed full name only. The shared
surname control gives both operators X's surname. The twins control
gives both X's entire name. The latter two can make the answer
unknowable. Do not credit an oracle with inferring the hidden owner.

Use exactly the same B salt in all three worker comparisons. Change
only A for incident scope, then only C for document scope. Treat
layouts as separate worlds. Deduplicate identical worker requests
within each family and salt. Score the eight crossings in order,
action order outermost, failure owner next, reply owner innermost.
Report primary results for salt 0 and sensitivity across 0 through 7.
Retain all variants for utility. A–B link counts have four distinct
order/failure opportunities per layout because C is irrelevant.
For matched coverage require both A alternatives and the failed field
for the roster comparison, both actions and the relevant query for
utility, and the two references for the bridge. Record literal
equality of extracted fields separately. This does not test substrings
inside fakes. Archive every cell, keeping the first full example
per family for inspection.
