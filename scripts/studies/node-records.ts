/// <reference types="node" />
import { Console } from "node:console";
import { Writable } from "node:stream";
import { inspect } from "node:util";
import type { PrecisionCase } from "./precision.ts";

const identities = [
  ["Rima Khalil", "Cotton Mill Ltd"],
  ["Ada O'Brien", "Copper Trail"],
  ["Alan Mensah", "Solace Supply LLC"],
  ["Marta Leitão", "Luz & Mar"],
  ["นที ชัย", "Forest Lane"],
  ["Mira Cohen", "Grove Studio"],
  ["Rui Carvalho", "Pine Street Press"],
  ["Lena Winter", "Tidepath Inc"],
  ["王 欣怡", "Haze Cloud"],
  ["Марія Коваль", "Carpathian Works"],
  ["Mia Chase", 'Oak "Blue" GmbH'],
  ["Anika Joshi", "Dune Radio"],
  ["Renée Dumas", "Boulangerie du Pont"],
  ["Olga Król", "Wrzos Sp. z o.o."],
  ["Ibrahim Yılmaz", "Blue Note"],
  ["Sven Larsson", "West Wind AB"],
  ["Clara Silva", "Water Tower"],
  ["Antoine Noël", "Pâtisserie d'Or"],
  ["Alexis Carr", "Pilot Light"],
  ["Yuna Tanaka", "Garden Path LLC"],
  ["Eva Nováková", "Vltava Media"],
  ["Mina Farouk", "Cotton Road Co."],
  ["Daniel Park", "Slate & Clay Ltd"],
  ["Keira O'Donnell", "Boulder Creek"],
  ["정우 한", "Swift Bridge"],
  ["Sofía Núñez", "Carbón Azul"],
  ["Amir Darzi", 'Fjord "North" AS'],
  ["Lidia Kaiser", "Flint Oak"],
  ["साक्षी मेहता", "Leaf Labs"],
  ["Dmitri Orlov", "Nine Islands"],
  ["Δανάη Λύρα", "Wind Chime"],
  ["Ella Knox", "Bright Point"],
  ["Tara Webb", "Side Street"],
  ["Nico Müller", "Nordlicht GmbH"],
  ["Linh Phạm", "Eastgate Works"],
  ["Iris Bloom", "Winter House Inc"],
  ["Nadia Bassi", "Alpine Systems"],
  ["Tomas Keller", "Quiet Hour"],
  ["Sasha Roy", "Moon River"],
  ["Leila Nasser", "Shoreline Studio"],
] as const;

const actions = [
  "Retry Login",
  "Download Report",
  "Reset Filter",
  "Select All",
  "Close Panel",
  "Refresh Cache",
  "Reopen Issue",
  "Copy Link",
];
const failures = [
  "Invalid Request",
  "Backend Unavailable",
  "Access Denied",
  "Service Timeout",
  "Unknown Command",
  "File Missing",
  "Query Failed",
];
const labels = [
  ["full_name", "company", "email", "phone", "title", "status"],
  ["contact_name", "organization", "contact_email", "mobile", "label", "message"],
];
const types = ["person", "org", "email", "phone"];
const formats = [
  "json",
  "wrapped1",
  "wrapped2",
  "wrapped3",
  "wrapped4",
  "inspect",
  "inspect-color",
  "cause",
  "table",
  "table-color",
  "table-fragment",
  "table-json",
  "table-color-json",
  "table-color-cause",
] as const;
type Format = (typeof formats)[number];
type Row = Record<string, string>;
type Split = "development" | "transfer";

const table = (batch: Row[], colors: boolean) => {
  let output = "";
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      output += chunk.toString("utf8");
      done();
    },
  });
  new Console({ stdout: stream, colorMode: colors }).table(batch);
  stream.end();
  return output;
};

const failure = (cause: unknown) => {
  const error = new Error("request rejected", { cause });
  error.stack =
    "Error: request rejected\n    at handle (queue.js:24:8)\n    at retry (tasks.js:78:3)";
  return inspect(error, { depth: 6, breakLength: 72, colors: false });
};
const jsonText = (text: string) => JSON.stringify(text).slice(1, -1);
const quoted = (text: string) =>
  inspect(text, { colors: false, breakLength: Infinity }).slice(1, -1);

const print = (batch: Row[], format: Format) => {
  if (format === "json" || format.startsWith("wrapped")) {
    const depth = format === "json" ? 0 : Number(format.at(-1));
    let input = JSON.stringify(batch);
    for (let i = 0; i < depth; i++) input = JSON.stringify({ payload: input });
    const wire = (value: string) => {
      let text = jsonText(value);
      for (let i = 0; i < depth; i++) text = jsonText(text);
      return text;
    };
    return { input, wire };
  }
  if (format === "cause") return { input: failure(batch), wire: quoted };
  if (format.startsWith("inspect"))
    return {
      input: inspect(batch, { breakLength: 68, compact: true, colors: format === "inspect-color" }),
      wire: quoted,
    };
  const output = table(batch, format.includes("color"));
  if (format.endsWith("-json"))
    return {
      input: JSON.stringify({ event: "failure", detail: output }),
      wire: (value: string) => jsonText(quoted(value)),
    };
  if (format === "table-color-cause")
    return { input: failure(output), wire: (value: string) => quoted(value) };
  if (format === "table-fragment")
    return { input: output.trimEnd().split("\n").slice(1, -1).join("\n"), wire: quoted };
  return { input: output, wire: quoted };
};

const record = (index: number, schema: number, clean: boolean) => {
  const [name, company] = identities[index]!;
  const action = actions[index % actions.length]!,
    status = failures[index % failures.length]!;
  const fields = labels[schema]!;
  const values = [
    name,
    company,
    "record" + index + "@acorn.test",
    "+1 202 555 01" + String(index).padStart(2, "0"),
    action,
    status,
  ];
  const entries = fields
    .map((key, i) => ({ key, value: values[i]!, type: types[i] }))
    .filter((cell) => !clean || !cell.type);
  return schema === 0 ? entries : entries.reverse();
};

export type PrintedRecord = PrecisionCase & { format: Format };
const rendered = (id: string, format: Format, rows: ReturnType<typeof record>[]): PrintedRecord => {
  const batch = rows.map((row) => Object.fromEntries(row.map(({ key, value }) => [key, value])));
  const { input, wire } = print(batch, format);
  const gold = [],
    controls = [];
  for (const { value, type } of rows.flat()) {
    const text = wire(value);
    const start = input.indexOf(text);
    if (start < 0 || input.indexOf(text, start + 1) !== -1)
      throw Error("Non-unique field in " + id + " " + format + " " + text);
    const end = start + text.length;
    if (type) gold.push({ start, end, type });
    else controls.push({ start, end });
  }
  return { id: id + "/" + format, input, format, gold, controls };
};

export const nodeRecords = (split: Split) => {
  const output: PrintedRecord[] = [];
  const offset = split === "development" ? 0 : identities.length / 2;
  for (let index = 0; index < identities.length / 2; index++) {
    for (const count of [1, 2]) {
      for (const schema of labels.keys()) {
        for (const clean of [false, true]) {
          const rows = Array.from({ length: count }, (_, i) =>
            record(offset + ((index + i) % (identities.length / 2)), schema, clean),
          );
          const id = [split, index, count, schema, clean ? "clean" : "mixed"].join("/");
          for (const format of formats) output.push(rendered(id, format, rows));
        }
      }
    }
  }
  return output;
};
