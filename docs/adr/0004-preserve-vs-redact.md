# ADR-0004: Preserve vs redact — precedence tiers, recall first

Status: accepted (validated by spike)

## Decision

Every span carries a **tier**; overlaps resolve top tier first, and losers are **trimmed
to their uncovered remainder, never dropped** — total redaction coverage can only grow.

| tier | name          | what sits here                                                       |
| ---- | ------------- | -------------------------------------------------------------------- |
| 500  | PRESERVE_FAKE | Leshy's own fake namespaces (ADR-0002) — idempotence                 |
| 400  | VALIDATED     | structural spans whose validator proved it (checksum, rule, grammar) |
| 350  | PRESERVE_RULE | preserve rules: values under id-ish keys, timestamps                 |
| 300  | STRUCTURAL    | regex-only structural matches (email, IP, …)                         |
| 200  | KEY_CONTEXT   | values under PII-suggesting keys                                     |
| 100  | SEMANTIC      | model spans                                                          |

The ordering encodes the policy questions:

- **A checksummed PESEL under an `id:` key is redacted** — VALIDATED (400) beats
  PRESERVE_RULE (350). A leak costs more than an over-scrub, always.
- **`user_id=98123` is preserved** even if the model tags it — PRESERVE_RULE beats
  SEMANTIC and KEY_CONTEXT. Debugging value survives.
- **A plausibility check does not reach VALIDATED.** A validator that only makes a
  candidate likely rather than proving it declares `heuristic: true`, and its spans stay at
  STRUCTURAL (300), below preserve rules. Phone's validator counts digits and rejects date
  shapes, so `{"trace_id": "1234 5678 9012"}` is preserved rather than scrubbed as a phone
  number, while a checksummed PESEL under an `id` key is still redacted.
- **A fake from a previous run is never re-scrubbed** — PRESERVE_FAKE beats everything.
  The `fake-*` rules for a country's own namespace ship with its pack (ADR-0008), so they
  load and unload with the detector that produced the value.

### Semantic noise filters (before tiering; all rule-based, spike-validated)

1. Pure timestamps and digits-only spans are never PII by themselves.
2. A span in key position (immediately before `:`⁄`=>`⁄`=`) names a field, not a value.
3. **Corroboration**: for types the model does not own (no enabled semantic detector —
   email, phone, ip…), a lone model guess needs an overlapping structural match, else it
   is dropped. Types with a semantic owner (person, address, org) trust the model.
4. Same-type spans merge, in two shapes. **Overlapping**: two detectors found one value at
   different extents (a structural email inside the key-context span for the whole field).
   **Adjacent across ≤6 chars of glue** (space/digits/punctuation): models return
   `street | building | city` as fragments, and a partial replacement would leak the
   remainder. The merged span covers the union and inherits its highest-tier constituent.

### Defaults

- Database preservation requires both an ID key and an ID-shaped value. Grouped
  numeric IDs are limited to `trace_id` and `order_id`. Personal and device identifier
  fields have dedicated detection rules. Operational timestamps retain their own rule.
- The `uuid` detector ships **disabled** — bare UUIDs in debug output are database ids.
  Enabling it for token-heavy domains is one line: `enable: ['uuid']`.
- The detectors for personal traits also ship **disabled**: `age`, `gender`, `orientation`,
  `beliefs`, `origin`, `marital-status`, `health`, `blood-type` and `income`. Such a value
  identifies nobody alone and is often the value being debugged. Turn them on in the
  settings or with `enable` when the text describes patients, employees or applicants.
- Everything above is data, not code: `PreserveRule { keys?, match?, isFake? }` in
  `leshy.config.ts` extends the same machinery (worked example in CLAUDE.md).

### Model noise and other spellings

- **Program text is not a name.** The model reads `OrderService`, `Redis` or
  `Europe/Warsaw` as organizations and places. `codeNoise.ts` drops model spans on stack
  frames, class-like names, products and paths. It never touches spans from rules, so a
  name under `full_name` is still replaced when it looks like code. A bare `name` next to
  fields such as `version`, `runs-on` or `primary_key` is treated as the name of a thing.
- **A weak guess needs a neighbour.** With the default model an `org` span below 0.5 or an
  `address` span below 0.4 is dropped after merging, unless a confident span sits right
  beside it. The lower cutoffs still apply first, because low-scoring fragments complete a
  street address. Thresholds set in the config switch this rule off.
- **A found value is followed into other spellings.** `Anna Nowak` is also replaced in
  `nowak_anna.pdf`, `AnnaNowak`, `anowak`, `Anny Nowak` and as a lone `Anna`. Each word gets
  the matching word of the same fake. A phone number is followed across separators and with
  or without its country code. Names that are also everyday words (`May`, `Mark`) are not
  followed alone.
  A model guess below 0.85 on a lowercase word is not followed either, because one mistake on
  `warehouse` would spread through the whole text.
- **The remaining doubt goes to the user.** Values that look sensitive but match no rule
  are listed beside the output with a button that redacts every occurrence. Copy and Save
  wait until the list is empty or marked as reviewed.

## Alternatives rejected

- **Confidence-weighted scoring** (blend model score with rules): opaque, untestable,
  and impossible to document ("why was this kept?"). Tiers are auditable.
- **Preserve winning over validated checksums**: turns a mislabeled column into a leak;
  contradicts recall-first.
- **Dropping overlapped lower-tier spans** (instead of trimming): a short high-tier match
  inside a long semantic span would silently un-redact the rest of it.

## Consequences

- Overlap resolution keeps the parts of a detection outside protected ranges.
  A new preserve rule can reduce coverage, so test it alongside a neighboring value
  that must still be redacted.
- The model spike checks 33 catches and verifies that protected examples survive.
- Explicit selections apply after automatic detection. They override preservation
  for each literal occurrence in the document. The worker receives the selections
  with each job and never persists them.

### Implementation notes (plan steps 3, 7 — deviations from the scaffold)

- **Protect only the matching range.** The model may tag the local part of a fake
  email as a name on a second pass. Protect the whole mailbox but trim only that
  interval from wider detections, so adjacent names still change. Treat a display
  name and mailbox as separate fields. A reserved domain can still contain a real
  local part. When it matches a known name, redact the mailbox unless its domain
  follows the generated two-part convention.
- **Overlapping same-type spans merge instead of trimming.** Trim-not-drop re-typed the
  leftover when the shorter span was the higher-tier one: the remainder was emitted as
  another span of the _loser's_ type and generated as that entity, so
  `"email": "foo@bar.com/extra"` produced two fake emails spliced together and
  `?email=…&token=abc` turned `&token=abc` into an email address. Merging settles the
  same-type case; trim-not-drop still governs spans of different types, where the remainder
  genuinely is a different entity and redacting it is the point.
- **Region sets are indexed, not scanned.** Every stage of `resolve()` asks "does this span
  hit that set of ranges?" once per span, and each answered by scanning its whole set, so
  the stage was quadratic in span count: a 460 KB paste spent 26.7 s of its 29.6 s in
  resolve. The preserve, fake-namespace, corroboration and already-chosen sets are now
  sorted, merged once and queried by binary search — same result, 29 ms on that input.
  Tier semantics are unchanged; only the lookup is.
- **MAC addresses use a narrow prefix.** Real devices also use locally
  administered addresses. Only the generated `02:4C:53` prefix in the expected
  format qualifies for preservation (ADR-0002). A real address in that range can
  still be mistaken for a fake. The IPv6 rule keeps `2001:db8::/32`.
- **Repeats of context-found values are replaced too.** After settling overlaps,
  `resolve()` follows names, usernames, organizations, addresses, streets and
  cities into unlabelled text. It also follows long phone, bank, national ID
  and birth date values, plus personal and device identifiers containing digits.
  Repeat matches respect kept values and operational timestamps. Most field names
  are excluded, with exceptions for speakers and identifying map keys.
  Common words in name fields can cause excess redaction elsewhere.
- **Speaker names can precede a colon.** A multi-word person prediction before a colon
  and whitespace survives the key filter at confidence 0.85 or higher. Immediately after
  a chat clock, the ordinary person threshold suffices. Quoted keys, equals signs and
  Ruby hash arrows still trigger the filter. A confident misclassification of a field
  label can cause extra redaction.
- **Multi-word person repeats also match by normalized identity.** The repeat pass
  compares NFC, lowercased parts separated by spaces or tabs, retaining original
  offsets and accents. This catches changes of case and spacing without joining lines.
  Single words and other entity types still require exact matches. The existing
  generator preserves casing, so variants can have differently cased fakes.
