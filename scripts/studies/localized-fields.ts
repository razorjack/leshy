import type { PrecisionCase } from "./precision.ts";

const labels = {
  english: "Full name",
  contact: "Contact person",
  de: "Ansprechpartner",
  pl: "Imię i nazwisko",
  fr: "Nom complet",
  es: "Nombre completo",
  it: "Nome e cognome",
  nl: "Volledige naam",
  br: "Nome completo",
  se: "Namn",
};
const people = {
  development: [
    "Vivian Faure",
    "Milan de Boer",
    "Mika van der Laan",
    "Anne-Lise Weiss",
    "Hà Trương",
    "Ali El Idrissi",
    "Nora Sønder",
    "Kofi Mensah",
    "Miguel da Silva",
    "Ewa Krajewska",
    "Sofia D'Angelo",
    "Eli Løkke",
  ],
  transfer: [
    "Aron van den Berg",
    "Laura de la Cruz",
    "Ana-Maria Pires",
    "João Silva",
    "Hana Šimek",
    "Mina Chowdhury",
    "Nina O’Connell",
    "Žan Novak",
    "Kira Al Masri",
    "Ion Popescu",
    "Zofia Nowak",
    "Dũng Nguyễn",
  ],
};

const renderings = (label: string) => {
  const key = label.toLowerCase().replaceAll(" ", "_");
  const camel = key.replace(/_(\p{L})/gu, (_, letter: string) => letter.toUpperCase());
  return {
    line: label + ": @\nstate: ready",
    pipe: "✔ " + label + ": @ | state=ready",
    bare: key + "=@ state=ready",
    quoted: key + '="@" state=ready',
    json: JSON.stringify({ [label]: "@", state: "ready" }),
    camel: JSON.stringify({ [camel]: "@", state: "ready" }),
    nested: JSON.stringify({ data: JSON.stringify({ [key]: "@", state: "ready" }) }),
    list: "- " + label + ": @\r\n  state: ready",
  };
};
const controls = (label: string) => {
  const key = label.toLowerCase().replaceAll(" ", "_");
  return {
    metadata: key + "_status=waiting for input",
    placeholder: JSON.stringify({ [key + "_placeholder"]: "Example Value" }),
    next: label + ":\nstate: ready",
    flag: label + ": false\nstate: ready",
    code: "form." + key + ".focus()",
    validation: label + ": must be provided",
    state: label + ": pending approval",
    command: label + ": Select All",
    missing: label + ": Field Required",
    translated: label + ": valeur manquante",
  };
};

type Split = keyof typeof people;
const cases = (language: string, label: string, split: Split) => {
  const rows: PrecisionCase[] = [];
  const templates = Object.entries(renderings(label));
  for (const [index, name] of people[split].entries()) {
    const variants = [name, name.toLowerCase(), name.normalize("NFD").replaceAll(" ", "  ")];
    for (const [style, value] of variants.entries()) {
      for (const [format, template] of templates) {
        const input = template.replace("@", value);
        const start = template.indexOf("@");
        const end = start + value.length;
        const next = input.indexOf("state", end);
        const id = [split, language, index, style, format].join("/");
        rows.push({
          id,
          input,
          format,
          gold: [{ type: "person", start, end }],
          controls: [{ start: next, end: next + 5 }],
        });
      }
    }
  }
  return rows;
};
export const localizedFields = (split: Split | "controls") => {
  const rows: PrecisionCase[] = [];
  for (const [language, label] of Object.entries(labels)) {
    if (split !== "controls") {
      rows.push(...cases(language, label, split));
      continue;
    }
    for (const [format, input] of Object.entries(controls(label))) {
      rows.push({ id: [split, language, format].join("/"), format, input, gold: [], controls: [] });
    }
  }
  return rows;
};

// Cross the exact same slots with placeholders and names. A second
// field must not predict which interpretation the generator chose.
const messages = [
  "Invalid Format",
  "Update Required",
  "awaiting input",
  "will be generated",
  "Not Available",
  "Enter Value",
  "champ obligatoire",
  "bitte ausfüllen",
  "brak danych",
  "dati mancanti",
  "Sem Informação",
  "campo obligatorio",
];

export const fieldReadings = () => {
  const rows: PrecisionCase[] = [];
  for (const [language, label] of Object.entries(labels)) {
    const templates = { alone: label + ": @", ...renderings(label) };
    for (const [index, name] of people.transfer.entries()) {
      for (const [layout, template] of Object.entries(templates)) {
        for (const [role, value] of [
          ["name", name],
          ["message", messages[index]!],
        ] as const) {
          const start = template.indexOf("@");
          const end = start + value.length;
          const input = template.replace("@", value);
          const id = [role, language, index, layout].join("/");
          const gold = role === "name" ? [{ type: "person", start, end }] : [];
          const controls =
            role === "name" && end < input.length ? [{ start: end, end: input.length }] : [];
          rows.push({ id, input, format: layout, gold, controls });
        }
      }
    }
  }
  return rows;
};
