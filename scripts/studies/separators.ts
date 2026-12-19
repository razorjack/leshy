import { accentExamples } from "./accents.ts";
import type { PrecisionCase } from "./precision.ts";

const records = {
  development: [
    ["Ticket 77", "closed"],
    ["Task 198", "assigned"],
    ["Report 15", "pending"],
    ["Case #32", "ready"],
    ["[10:31:45]", "queued"],
    ["INFO", "complete"],
  ],
  transfer: [
    ["Incident 48", "resolved"],
    ["Issue 209", "draft"],
    ["Job 65", "running"],
    ["Request #17", "new"],
    ["[17:06:22]", "blocked"],
    ["DEBUG", "received"],
  ],
} as const;

export const separators = { slash: " / ", pipe: " | ", dash: " - ", dot: " · ", arrow: " > " };
type Split = keyof typeof records;
type Cell = { text: string; mark: string };
const clear = (text: string): Cell => ({ text, mark: "" });
const person = (text: string): Cell => ({ text, mark: text });

const readings = (split: Split, item: number, layout: number, style: number) => {
  const values = accentExamples[split];
  const [name, status, action] = values[item]!;
  const [prefix, suffix] = records[split][layout]!;
  const spell = (value: string) => {
    if (style === 1) return value.toLowerCase();
    if (style === 2) return value.toUpperCase();
    return value;
  };
  const full = spell(name);
  const mark = full.split(" ")[0]!;
  const sender = values[(item + layout + 1) % values.length]![0];
  const recipient = values[(item + layout + 8) % values.length]![0];
  return {
    person: [clear(prefix), person(full), clear(suffix)],
    status: [clear(prefix), clear(spell(status)), clear(suffix)],
    action: [clear(prefix), { text: mark + " " + spell(action), mark }, clear(suffix)],
    people: [person(sender), person(full), person(recipient)],
  };
};

export interface SeparatorCase extends PrecisionCase {
  dividers: number[];
}

const render = (id: string, cells: Cell[], delimiter: string): SeparatorCase => {
  const row: SeparatorCase = {
    input: "",
    id,
    format: id.split("/").at(-1)!,
    gold: [],
    controls: [],
    dividers: [],
  };
  for (const { text, mark } of cells) {
    if (row.input) {
      row.dividers.push(row.input.length + 1);
      row.input += delimiter;
    }
    const start = row.input.length;
    row.input += text;
    if (mark) row.gold.push({ start, end: start + mark.length, type: "person" });
    if (mark.length < text.length)
      row.controls.push({ start: start + mark.length, end: row.input.length });
  }
  return row;
};

const addressCases = (split: Split) => {
  const parts =
    split === "development"
      ? ["Flat 77", "Block 34", "Unit 507", "Suite 2"]
      : ["Room 88", "Floor 3", "Building 19", "House 47"];
  const roads =
    split === "development"
      ? ["Maple Road", "Pine Walk", "Gate Street", "Rose Hill"]
      : ["Orchard Close", "Snow Court", "Summer Lane", "Fox Crossing"];
  const towns =
    split === "development"
      ? ["Lakewood", "Hamilton", "York"]
      : ["Riverside", "Chester", "Brighton"];
  const rows: SeparatorCase[] = [];
  for (const part of parts)
    for (const road of roads)
      for (const town of towns) {
        for (const [style, prefix] of ["", "address=", "address: ", 'address="'].entries()) {
          const row = render(
            [split, rows.length, style, "address", "slash"].join("/"),
            [clear(prefix + part), clear(road), clear(town)],
            separators.slash,
          );
          row.controls = [];
          row.gold.push({ start: prefix.length, end: row.input.length, type: "address" });
          if (prefix.endsWith('"')) row.input += '"';
          rows.push(row);
        }
      }
  return rows;
};

export const separatorCases = (split: Split) => {
  const rows: SeparatorCase[] = [];
  for (const item of accentExamples[split].keys()) {
    for (const layout of records[split].keys()) {
      for (const style of [0, 1, 2]) {
        for (const [role, cells] of Object.entries(readings(split, item, layout, style))) {
          for (const [format, delimiter] of Object.entries(separators)) {
            const id = [split, item, layout, style, role, format].join("/");
            rows.push(render(id, cells, delimiter));
          }
        }
      }
    }
  }
  return rows.concat(addressCases(split));
};
