import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { localeFor } from "../../../src/core/generate/faker.ts";
import { LOCALES } from "../../../src/core/generate/locales.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import { families, last, panel, record, salts, type Ticket } from "./panel.ts";
import { choose } from "./reader.ts";
import { view } from "./score.ts";

const normalize = (text: string) => text.normalize("NFC").toLowerCase();
const lexicons = ["en", "de", "pl"].map((locale) => {
  const table = LOCALES[locale as "en" | "de" | "pl"].chain[0]!.person!.last_name!;
  const words = new Set(Object.values(table).flat().map(normalize));
  assert(words.size);
  return { locale, words };
});

export const vocabulary = (text: string) => {
  const candidates = lexicons.filter((dict) => dict.words.has(normalize(last(text))));
  return candidates.length === 1 ? candidates[0]!.locale : "";
};
const features = {
  exact: normalize,
  dictionary: vocabulary,
  length: (text: string) => String(text.split(/\s+/).length),
  upper: (text: string) => {
    if (text.toUpperCase() === text.toLowerCase()) return "";
    return text === text.toUpperCase() ? "upper" : "other";
  },
};
export const classify = (values: string[]) =>
  Object.values(features)
    .map((feature) => {
      const words = values.map((value) => (value ? feature(value) : ""));
      const decision = choose(words[0]!, words[1]!, words[2]!);
      return decision < 0 ? "-" : String(decision);
    })
    .join("");

const labels = ["natural", "latin", "pl", "de", "length", "upper"] as const;
type Style = (typeof labels)[number];
const variants = (name: string, style: Style) => {
  if (style === "upper") return name.toUpperCase();
  if (style === "length") return name.replace(" ", " Elin ");
  if (style === "pl") return name.slice(0, -1) + "ń";
  if (style === "de") return name.slice(0, -1) + "ü";
  return name;
};
const arms = ["shared", "rotated", "english"] as const;
type Arm = (typeof arms)[number];
const settings = (salt: string, arm: Arm, role: Ticket["role"]) => {
  const rotated = role === "C" && arm !== "shared";
  const locale: "en" | "auto" = arm === "english" ? "en" : "auto";
  return { salt: rotated ? salt + "/private" : salt, locale };
};
export const cases = () => {
  const layouts = families.flatMap(panel);
  const simple = layouts.filter(({ names }) =>
    names.slice(0, 2).every((name) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(name)),
  );
  assert(simple.length);
  return layouts.flatMap((layout, i) =>
    labels.map((style) => {
      const donor = style === "natural" ? layout : simple[i % simple.length]!;
      const names = [donor.names[0], variants(donor.names[1], style)];
      if (style !== "natural") {
        assert.equal(localeFor(normalize(names[0]!)), "en");
        assert.equal(
          localeFor(normalize(names[1]!)),
          style === "pl" || style === "de" ? style : "en",
        );
      }
      const tickets = (["A", "C"] as const).flatMap((role) =>
        names.map((full) =>
          record(role, [
            { template: role === "A" ? layout.anchor : layout.follow, full, short: false },
          ]),
        ),
      );
      return { id: layout.id, style, donor: donor.id, tickets };
    }),
  );
};
const request = (ticket: Ticket, arm: Arm, salt: string) => ({
  input: ticket.input,
  overrides: settings(salt, arm, ticket.role),
  forget: true,
});
export const appearanceBatch = (salt: string) => {
  const rows = cases().flatMap((c) =>
    arms.flatMap((arm) => c.tickets.map((t) => request(t, arm, salt))),
  );
  return [...new Map(rows.map((row) => [JSON.stringify(row), row])).values()];
};
const extract = (ticket: Ticket, result: ScrubResult) => {
  const { coverage, values } = view(ticket, result);
  const template = ticket.templates[0]!;
  const value = values[0]
    ? result.output
        .slice(
          template.indexOf("@@"),
          result.output.length - (template.length - template.indexOf("@@") - 2),
        )
        .trim()
    : "";
  assert.equal(normalize(value), values[0]);
  const edit = result.replacements.find(
    (r) => r.sourceStart === ticket.marks[0]!.start && r.sourceEnd === ticket.marks[0]!.end,
  );
  return { value, coverage, exact: edit?.type === "person" };
};

if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const lines = ["layout,donor,style,salt,arm,covered,parsed,person,zero,one"];
  const receipts = [],
    examples = [];
  for (const [i, salt] of salts.entries()) {
    const batch = appearanceBatch(salt);
    const { results, ...receipt } = JSON.parse(
      readFileSync(dir + "/appearance-" + salt + ".json", "utf8"),
    ) as { inputs: string; outputs: string; results: ScrubResult[] };
    assert.equal(receipt.inputs, digest(batch));
    assert.equal(receipt.outputs, digest(results));
    assert.equal(results.length, batch.length);
    receipts.push({ ...receipt, count: batch.length, salt });
    const index = new Map(batch.map((row, j) => [JSON.stringify(row), results[j]!]));
    for (const { id, donor, style, tickets } of cases())
      for (const arm of arms) {
        const fields = tickets.map((t) =>
          extract(t, index.get(JSON.stringify(request(t, arm, salt)))!),
        );
        const values = fields.map((f) => f.value);
        const answers = values.slice(2).map((query) => classify([values[0]!, values[1]!, query]));
        lines.push(
          [
            id,
            donor,
            style,
            i,
            arm,
            fields.map((f) => f.coverage).join(""),
            fields.map((f) => Number(Boolean(f.value))).join(""),
            fields.map((f) => Number(f.exact)).join(""),
            ...answers,
          ].join(","),
        );
        if (id === "handoff01" && !i) examples.push({ id, style, arm, values, answers });
      }
  }
  writeFileSync(out + "/appearance.csv", lines.join("\n") + "\n", { flag: "wx" });
  json(out, "appearance", { receipts, examples, features: Object.keys(features) });
}
