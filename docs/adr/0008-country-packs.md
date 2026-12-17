# ADR-0008 · Country packs and output locales

Accepted.

## Decision

A country pack selects rules for reading the input. A locale selects how to
write replacements. A German log can contain Polish identifiers, and the reader
may want generated names in English.

For example, this [configuration](../../leshy.config.ts) loads the Polish and
German packs and uses English for generated names.

```ts
export default defineConfig({ countries: ["pl", "de"], locale: "en" });
```

Omitting `countries` loads every pack. An empty array loads none. All packs
are on by default because missing a national ID has a higher cost than
replacing an unrelated number. The [registry](../../src/core/packs/index.ts)
covers Brazil, Canada, France, Germany, India, Italy, the Netherlands, Poland,
Spain, Sweden, the United Kingdom and the United States.

## What belongs in a pack

Put national identifiers, local address patterns, field aliases and related
generators and preserve rules in `src/core/packs/<iso2>/`. Use a lowercase
two-letter country ID. General formats such as email, IP and IBAN stay in
the [built-in registry](../../src/core/detect/detectors/index.ts).

[Configuration resolution](../../src/core/config.ts) puts selected packs
before built-ins in registry order. Order matters for field lookup and
[equal-tier, equal-length matches](0004-preserve-vs-redact.md). Each pack
contributes aliases to existing detectors. All aliases apply together, so
avoid ambiguous names such as Italian `cap` in code. Removing a pack also
removes its aliases and preserve rules. Individual detectors still have
their own switches.

## Adding a pack

1. Define a [`CountryPack`](../../src/core/types.ts) and register it. The
   [Polish pack](../../src/core/packs/pl/index.ts) includes dedicated generators
   and preservation. The [Dutch pack](../../src/core/packs/nl/index.ts) uses
   [shared helpers](../../src/core/packs/shared.ts).
2. Decide what evidence the identifier needs. Many ordinary nine-digit numbers
   pass the BSN or SIN check. Compact forms need a label or key. Use
   `heuristic: true` for a validator that establishes only plausibility.
3. Choose how to generate replacements. `nationalId` reshapes the value and
   retries to avoid passing the check. Other formats use a recognizable range,
   such as `QQ` for UK National Insurance numbers. Add a pack-local preserve
   rule if a second pass could claim the generated range.
4. Test with the pack alone, with all packs and without it. Include a negative
   example from another domain and check the output of a second scrub.

## Adding a locale

The [locale table](../../src/core/generate/locales.ts) defines Faker fallback
chains, address order, company suffixes and optional detection markers.
Automatic selection scores markers per value and defaults to English.
Locales without markers need explicit selection. Linked names and mailboxes
share the same locale hint. Company suffix matching uses all bundled suffixes
so changing locale can still preserve `GmbH`.

Locale data ships in the bundle because generation is synchronous. The
current list uses Latin scripts. Supporting other scripts requires a strategy
for email local parts, which currently retain only a narrow ASCII character set.
