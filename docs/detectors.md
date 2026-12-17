# Add a detection rule

For a single document, select the sensitive text in **Original** and choose
**Redact all matches**. For a recurring pattern, use Settings. Edit the
TypeScript configuration when a rule needs a validator, a custom replacement
or a default shared by everyone who builds your copy.

## Rules in Settings

Under **Your rules**, choose a replacement type, enter a pattern and click
**Add rule**. Enter JavaScript regular expressions without surrounding slashes
or flags. Use synthetic examples when testing. The app saves the pattern and
label in local storage.

| Field        | Example         | What matches                                             |
| ------------ | --------------- | -------------------------------------------------------- |
| Text pattern | `\bTKT-\d{6}\b` | Every occurrence of a ticket number such as `TKT-004219` |
| Key pattern  | `^badge_no$`    | The value assigned to `badge_no`, regardless of key case |

The two patterns provide independent ways to find a value. Supplying a key
doesn't restrict where the text pattern runs.

**Keep as is** works differently. A key pattern limits the rule to matching
fields. Add a value pattern to narrow it further. For example, use `^build_ref$`
and `^[a-f0-9]{12}$` to keep a 12-character lowercase hex reference in that
field. A value pattern alone tests detected values throughout the document.
[Validated matches](adr/0004-preserve-vs-redact.md) can still override the rule.

## Project configuration

This complete [leshy.config.ts](../leshy.config.ts) example enables UUID
detection, gives tickets a custom replacement and protects build references.
The app bundles this file, so keep private salts and production values out of it.

```ts
import { defineConfig } from "./src/core/config.ts";

export default defineConfig({
  enable: ["uuid"],
  detectors: [
    {
      id: "ticket",
      label: "Ticket number",
      type: "ticket",
      kind: "structural",
      enabled: true,
      match: /\bTKT-\d{6}\b/g,
      generate: ({ seed }) => "TKT-" + String(seed % 1_000_000).padStart(6, "0"),
    },
  ],
  preserve: [{ id: "build-ref", keys: /^build_ref$/i, match: /^[a-f0-9]{12}$/, enabled: true }],
});
```

Try this line in the app.

```text
ticket=TKT-004219 note="see TKT-004219" ticket=TKT-42
```

Both six-digit tickets should change to the same number. The ticket rule
ignores the short value. Hover over a replacement to check the detector label.
If another detector claims a value, you can turn off the semantic model in
Settings to test the rules alone. The replacement keeps the ticket format, so
a second scrub can match it again.

[`resolveConfig`](../src/core/config.ts) combines selected country packs,
built-ins, project detectors and UI rules in that order. Saved UI overrides
take precedence over project defaults. Assign each detector a unique `id` for
settings and lookup. Its `type` describes what it found. Several detectors can
share one type.

## Choose a detector kind

| Kind         | Use when                                            | Example                                                        |
| ------------ | --------------------------------------------------- | -------------------------------------------------------------- |
| `structural` | A global regular expression finds the entire value. | [Card number](../src/core/detect/detectors/creditCard.ts)      |
| `key`        | The field name identifies the value.                | [City or postal code](../src/core/detect/detectors/address.ts) |
| `custom`     | A function needs to return precise source ranges.   | [Base64 text](../src/core/detect/detectors/encodedText.ts)     |
| `semantic`   | A model label describes the entity in free text.    | [Organization](../src/core/detect/detectors/org.ts)            |

Any kind can declare `keys`. The field scanner tries matching detectors in order.
Use `accepts` to decline a value and let the next detector try. A structural
`validate` check applies to pattern hits independently of key matches. Mark
plausibility checks `heuristic: true` so they don't outrank preserve rules.

Use the [detector types](../src/core/types.ts) and existing
[generators](../src/core/generate/generators.ts) where possible. A generator
must be deterministic and avoid quotes, backslashes and line breaks.
[ADR-0002](adr/0002-consistency-derivation.md) explains how to preserve linked
identities and handle collisions.

## Contribute a built-in

Register general rules in the [detector list](../src/core/detect/detectors/index.ts).
For a national ID, regional address format or local field alias, use a
[country pack](adr/0008-country-packs.md). The [Polish NIP detector](../src/core/packs/pl/nip.ts)
shows how a pack can pair a local checksum with a shared generator.

Test a match, a near miss, repeats and a neighboring value that should survive.
Check both the detected range and the final text. For pack rules, run the case
with and without that pack. Add representative cases to the
[fixtures](../tests/fixtures/) and follow the [test guide](development.md).
