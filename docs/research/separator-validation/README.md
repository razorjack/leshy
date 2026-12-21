# Restoring separators broke Keep in both desktop views

**Reject the frozen candidate.** On two new synthetic panels, restoring
punctuation after generation left the pseudonyms intact. It also made
876 of 883 previously successful Keep actions ineffective and returned
punctuation inside 89 private display strings. Either result fails the
[decision criteria](../separator-protocol.md). The desktop engine and
default model are unchanged.

## Independent comparison

The [earlier study](../crossing/README.md) measured no marked coverage
loss on its development suites. The new panels deliberately distinguish
an external field separator from a separator inside a single identity.
Both use GLiNER X-Small in WebAssembly. Each row below reports one
author's 24 layouts crossed with 16 names, four roles and six renderings.
Both salts gave identical counts. We count the inputs once.

| Panel                       | Inputs | Changed outputs | Moved ranges | External prefixes | Internal prefixes | Newly failed Keep |
| --------------------------- | -----: | --------------: | -----------: | ----------------: | ----------------: | ----------------: |
| [Infrastructure](infra.csv) |  9,216 |             518 |          541 |               473 |                68 |               538 |
| [Product](product.csv)      |  9,216 |             342 |          342 |               321 |                21 |               338 |

The changes reached 13 infrastructure layouts and six product layouts,
with all 16 spellings affected in each panel. Some documents had more
than one moved range. Of 860 changed outputs, 291 were technical
controls. Returning punctuation left the underlying false alarms in
place. The other 569 included 555 pre-existing partial misses and five
whole misses by letter and number coverage. The repair covered no
additional personal text.

Of the 883 restored prefixes, 794 returned 1,588 visible source units
outside private labels. The other 89 returned 178 marked units, always
a delimiter and a space. There were 55 inverted names and 34 display
aliases. In infrastructure these losses spanned 13 layouts and 15
spellings. In product they spanned two layouts and 11 spellings.
**No new letter or digit was exposed.** A marked-unit loss measures
a violation of the specified whole-label policy. It does not show
that a reader learned the identity.

## What the user saw

In a colored rollout log, the original match was `: Idra`. The output
below omits terminal color codes.

```text
Input       Approved by: Idra Mornell
Original    Approved bylenore Sawayn Mornell
Candidate   Approved by: lenore Sawayn Mornell
```

The surname was visible in both outputs. Clicking the candidate's
replacement added `Idra` to the Kept list. After the scan finished,
the replacement was still there. The same thing happened in table
view. Both actions restored the original input on the shipping build.

The [text view](../../../src/lib/components/OutputPane.svelte) and
[table](../../../src/lib/table.ts) recover the original text from
the source offsets. The candidate shortens that range after detection.
The [resolver](../../../src/core/detect/resolve.ts) checks exact
candidate text when creating protected regions. A shortened selection
can therefore lose the connection to the match that produced it.

| Request on the original input                | Infrastructure failures | Product failures |
| -------------------------------------------- | ----------------------: | ---------------: |
| Original Keep with original range            |                 0 / 541 |          0 / 342 |
| Candidate Keep with displayed range          |               538 / 541 |        338 / 342 |
| Candidate Keep with original range           |                 0 / 541 |          0 / 342 |
| Candidate manual Redact with displayed range |                 0 / 541 |          0 / 342 |

In a retrospective check, all seven successful shortened Keep actions
had a separate raw prediction with exactly the displayed bounds.
None of the 876 failures had one. In a constructed replay, adding a
second prediction for `Idra` alongside `: Idra` changed Keep from
failure to success without changing either initial result. Two
indistinguishable outputs can behave differently on the next action.

All seven successes involved internal punctuation. **Every external
restoration broke Keep.** Relaxing the policy for internal punctuation
would still leave those 794 failures. Supplying the old range is a
diagnostic. It does not resolve which occurrences users intend to keep
across different spellings.

## Mapping and safety checks

- Every retained fake differed from generating the displayed span
  in isolation. Across documents, 16 of 51 distinct shortened texts in
  infrastructure and nine of 43 in product had multiple fakes at a
  fixed salt. We found no such conflict within a single changed input.
- A [constructed two-hit test](../../../tests/separator-validation.test.ts)
  with `| Marta` and `: Marta` produced two table rows named `Marta`
  with different fakes. A custom generator returning `Elsa` for `| Elsa`
  also passed the original collision check but failed the experimental
  renderer's assertion when the displayed source became `Elsa`.
  Both are stress tests with injected predictions.
- Replay found no changed fakes or leftovers, offset or style failures,
  new whole or full-string exposures, added visible damage or new alarms.
  Of 3,072 edit pairs, 297 already changed the output for the unchanged
  prefix. The candidate introduced and resolved zero such differences.
  All 3,072 JSON cases, including 768 stringified payloads, were inactive.
  They provide no positive evidence for restoring syntax inside JSON.
- Each [Electron worker](worker.json) matched all 4,008 expected results
  at the default salt. The 908 distinct inputs included all 860 changed
  documents and 48 unchanged edit partners. The rest were 451 undo
  requests and 2,649 corrections. Agreement means the experimental
  worker reproduced the failures.
- The [methods](methods.md) distinguish worker requests, actual button
  clicks and mocked clipboard checks. These related synthetic renderings
  measure the behavior of the frozen policy under stress. They cannot
  estimate how often people encounter these errors in real logs.

## Next experiment

Keep the original match available for generation and corrections.
Test a separate highlight range first on repeated values and on names
next to independently identified field boundaries. Require an explicit
policy for multiple matches with the same displayed text. Even perfect
Keep behavior would leave the private-label failures unresolved. Test
any revised candidate on new cases. These panels are now development
data.
