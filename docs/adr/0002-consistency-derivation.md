# ADR-0002 · Consistent replacements without a saved mapping

Accepted. The app switched from a public default salt to a random salt before
the first release.

## Decision

Derive replacements from the original value, its type and a private salt.
A saved lookup table would contain the personal data Leshy is meant to remove.
Derivation gives repeatable results across sessions without keeping that table.

The [settings dialog](../../src/lib/components/SettingsDialog.svelte) draws
[128 random bits](../../src/lib/salt.ts) on first use and saves the salt locally.
A user can transfer a salt to another device to reproduce the mapping with the
same configuration and generator version. The core fallback `leshy-v1` keeps
tests and benchmarks reproducible. It is public. Anyone who knows a salt can
run candidate names or dates through the same algorithm and compare outputs.
The UI ignores empty salt edits to avoid falling back to that value.

## From text to seed

1. [Normalize](../../src/core/generate/derive.ts) to NFC, trim the ends and
   collapse whitespace. Lowercase emails and person names without removing
   accents. For phones, PESEL, SSN, Steuer-ID, cards and IBANs, remove
   separators and uppercase the alphanumeric payload.
2. Encode `leshy:v1:${salt}:${scope}:${key}` as UTF-8. Take the first four
   bytes of SHA-256 as an unsigned big-endian integer. The normal scope is
   the entity type. The [generation context](../../src/core/generate/context.ts)
   caches seeds for one scrub.
3. Generate the fake from the seed, source shape and [locale](0008-country-packs.md).
   `seedFor` mixes an already derived seed with a sub-scope for additional
   draws. All derivations from original text use SHA-256 with the full salt.

`Jan Kowalski` and the local part of `jan.kowalski@example.com` yield the same
name tokens. Both derive `personSeed` in the `linked-person` scope. They also
use those tokens to infer a locale, so punctuation in a login can't select
a different name generator. A detected first name can refer back to the full
identity and reuse just the first word of the replacement.

Pin `@faker-js/faker` exactly. Its datasets affect the output for a given seed.
Treat upgrades and changes to derivation as mapping changes and review the
[golden outputs](../../tests/scrub.test.ts).

For API keys, only a recognized vendor prefix can pass through unchanged.
Preserving an arbitrary prefix would reveal part of every secret identified
solely by a field name.

## Rejected candidates

The [engine](../../src/core/engine.ts) rejects empty replacements, forbidden
characters, the decoded original and any detected source text. For whole
identities it also rejects a fake already assigned to a different normalized
value in this run. Two people may share a first name.

The engine retries up to eight times with `:retry:n` added to the scopes,
then tries a deterministic numeric or `redacted_` placeholder. If that also
fails, the scan fails. Retrying changes the linked seed too. A collision can
therefore break a name/email link or change a replacement between documents.

### Lists of separately predicted people

When the model supplies each complete name and the resolver joins
at least three on a standalone line across the same spaced slash, dash
or middle dot, [restore the individual spans](../../src/core/detect/nameLists.ts)
after acceptance. Each name gets its own existing person mapping.
Previously one fake could replace the entire list. Preserve a merged
prediction if any prediction touches a separator or a part lacks a
separate full-name prediction. This changes mappings for those lists
without changing how Leshy derives a seed from one name.

### Two-part names in uncased scripts

For two components made of Unicode other letters (`Lo`) with optional
combining marks, keep both components in the linked identity key.
The previous token filter could drop a single letter or a component
containing a vowel mark. For example, `민수 박` and `민수 김` both reduced
to `민수`. If neither component qualified, an isolated reference could
derive its seed from only the isolated word.

This changes existing mappings for affected names, login names and
mailbox local parts with the same two tokens. NFC normalization keeps
canonically equivalent spellings together. A component in a direct
reference can reuse the corresponding word of a declared name, including
when a model independently recognized the same range as a person.
Position means order in the record. It does not imply a cultural naming
convention. When two declarations compete for the same component, this
rule does not select an owner.

### Canonically equivalent addresses

The engine passes full addresses to generation in NFC after decoding.
The seed already used NFC, but automatic locale selection read the
original spelling. A decomposed umlaut could select English instead of
German and produce a different address from the same seed. Existing
pseudonyms can change for decomposed addresses with automatic locale
selection. Source offsets still refer to the unmodified input.

### Form-encoded values

For names, companies and address fields in query strings, Leshy reads
a raw `+` as a space before percent decoding. A standalone person field
such as `reviewer=Ana+Xu` also uses this interpretation. An encoded
`%2B` stays a literal plus. The engine finds parameter boundaries before
decoding so an encoded ampersand can stay part of a company name.

This changes existing mappings for values whose raw plus signs previously
contributed to the seed. For example, `Ana+Xu` in a form now uses the same
seed as `Ana Xu` in JSON. Leshy writes spaces as plus signs again in
these form values. Email aliases and phone prefixes retain their own
interpretation of a plus sign.

### Nested JSON strings

The same field in compact JSON and inside a stringified payload uses
the compact field spelling for derivation. Each string wrapper doubles
the backslashes before a quote and adds one. Leshy removes up to six
wrappers when the delimiters match that pattern on both sides of the
entire span. Each intermediate spelling must round-trip through the
JSON serializer. The original source still determines the output encoding.

This changes some existing pseudonyms. For example, a company containing
literal quotes such as `Oak "Blue" GmbH` previously retained extra
backslashes in its seed after three nested wrappers. The compact record
keeps its existing mapping. The [regression tests](../../tests/json-payload.test.ts)
check both spellings with two salts.

## Unquoted company fields

A bare company field ending in a distinctive legal form can now use
the whole name as the generator input. This changes previously partial
mappings such as `company=Juniper Orchard LLC`. The unquoted company
and its quoted spelling can now receive the same fake. A shorter
mention of `Juniper` keeps its own mapping. The resolver still uses
the first word as repeat evidence before [completing the company](../../src/core/detect/completeCompanies.ts).
The [tests](../../tests/company-lines.test.ts) check both forms and
the interaction with explicit keeps.

## Repeated display names

When a declared full name repeats with different capitalization or
Unicode composition, the model can split it or assign a different type.
The [resolver](0004-preserve-vs-redact.md) can now use the full name for
that occurrence. This changes existing output where several fragments
previously produced separate fakes or an organization or address generator
handled the repeat. The original declaration, seed derivation and generator
stay the same. The [heading tests](../../tests/declared-heading.test.ts)
cover a conflicting company name and explicit user choices.

## Scrubbing the output again

[Preserve rules](../../src/core/preserve.ts) recognize certain generated formats.
Country-specific rules load with their packs.

| Type                 | Generated convention                                  |
| -------------------- | ----------------------------------------------------- |
| Email and hostname   | `.example`                                            |
| Public IPv4 and IPv6 | TEST-NET ranges and `2001:db8::/32`                   |
| MAC                  | Prefix `02:4C:53`                                     |
| US SSN               | Group `00`                                            |
| Polish PESEL         | Month codes 41 through 52, with a recomputed checksum |

These conventions have limits. A real network interface can share the MAC
prefix. A reserved email domain can still have a real name before the `@`.
[The resolver](0004-preserve-vs-redact.md) checks those mailboxes against
names found elsewhere.

A second pass can change names, addresses, companies and other values without
a recognizable fake format. Exempting every name that Faker can produce would
also exempt real people. Adding invisible markers would change the copied text.

### Repeated names after a terminal color command

If a semantic person prediction starts on the final `m` of an SGR
command, terminal projection removes that letter from the displayed
name. Use the same visible name as the owner of linked parts when
the complete name repeats in the same order and spelling immediately
after another SGR command. Check [both source positions](../../src/core/detect/variants.ts).
A literal prefixed `m` belongs to the name.

This changes existing pseudonyms for affected linked components, even
with the same salt. The change leaves source ranges and the generator
intact. It does not extend to an isolated surname, a login, a reversed
name or an unstyled copy. Linking predictable technical words to a
surname can disclose that surname. The [mapping study](../research/context-owner.md)
also records remaining differences from middle-name generation and
retries. Full and component generation can still disagree.
