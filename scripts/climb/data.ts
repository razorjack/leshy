import { extraDevelopment } from "./extended.ts";
import { cleanDocuments } from "../../tests/fixtures/cleanDocuments.ts";
import { coverage } from "../../tests/fixtures/coverage.ts";
import { probeInput, probes } from "../../tests/fixtures/release.ts";
import { fieldsFor, render, type Example } from "../benchmark/corpus.ts";

export type Case = Omit<Example, "locale"> & { fragments?: string[] };
type Locale = Example["locale"];
export type Templates = (locale: Locale, index: number) => Record<string, string>;

export const phrases = {
  en: ["Could you reach", "This was signed by", "Forward the receipt to"],
  pl: ["Proszę o kontakt z", "Dokument podpisuje", "Wyślij potwierdzenie do"],
  de: ["Bitte kontaktieren Sie", "Unterzeichnet von", "Quittung senden an"],
};

const development: Templates = (locale, i) => ({
  chat: "{name}: retry job #" + i + "?",
  turn: "{name}: " + phrases[locale][0] + " {name}? #" + i,
  note: phrases[locale][0] + " {name} ({org})",
  json: '{"retry":' + i + ',"data":{"full_name":"{name}","address":"{address}"}}',
  field: "ERROR retry=" + i + ' detail="{name} / {org}"',
  csv: 'user,email,destination\n"{name}",{email},"{address}"',
  clean: "Build Target: pending (job " + i + ")",
  trace: "Error: Cannot convert undefined to object\n  at Store.find (lib/store.js:" + i + ":7)",
});

// Render after transforming templates so all offsets follow the new input.
const variants = (template: string) => ({
  base: template,
  upper: template.replaceAll("{name}", "{upper}"),
  spaced: template.replaceAll("{name}", "{spaced}"),
  surrounded: "[worker] starting\n" + template + "\n[worker] done",
  nested: JSON.stringify({ error: { message: template } }),
  windows: "TRACE\r\n" + template.replaceAll("\n", "\r\n") + "\r\n",
  unicode: "🛠 " + template,
});

export const generate = (
  templates: Templates,
  seed: number,
  split: "dev" | "validation" | "final",
) => {
  const cases: Case[] = [];
  const seen = new Set<string>();
  for (const locale of ["en", "pl", "de"] as const) {
    const noise = Array.from({ length: 64 }, (_, n) => "worker " + n + " retry pending").join("\n");
    const cue = { dev: 0, validation: 1, final: 2 }[split];
    const log = "{name}: " + phrases[locale][cue] + " {org}\n" + noise + "\nowner={name}";
    cases.push({
      id: [split, locale, "long"].join("/"),
      format: "long",
      ...render(log, fieldsFor(locale, seed++)),
    });
    for (let i = 0; i < 6; i++) {
      for (const [format, template] of Object.entries(templates(locale, seed))) {
        const fields = fieldsFor(locale, seed++);
        for (const [variant, text] of Object.entries(variants(template))) {
          const values =
            variant === "unicode"
              ? {
                  ...fields,
                  name: fields.name.normalize("NFD"),
                  org: fields.org.normalize("NFD"),
                  address: fields.address.normalize("NFD"),
                }
              : fields;
          const rendered = render(text, values);
          if (seen.has(rendered.input)) continue;
          seen.add(rendered.input);
          cases.push({ id: [split, locale, i, format, variant].join("/"), format, ...rendered });
        }
      }
    }
  }
  return cases;
};

const regression = (id: string, marked: string): Case => ({
  id,
  format: "regression",
  gold: [],
  ...probeInput(marked),
});

export const developmentCases = (): Case[] => [
  ...generate(development, 40000, "dev"),
  ...extraDevelopment(),
  ...cleanDocuments.map((input, i) => ({ id: "control/" + i, format: "control", input, gold: [] })),
  ...Object.entries(probes).map(([name, value]) => regression("release/" + name, value)),
  ...Object.entries(coverage).flatMap(([group, values]) =>
    values.map((value, i) => regression("coverage/" + group + "/" + i, value)),
  ),
];
