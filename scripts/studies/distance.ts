import type { PrecisionCase } from "./precision.ts";

// Deliberate word collisions, not a population sample of surnames.
const labels = [
  "Home Page",
  "Current Branch",
  "Required Field",
  "Test Case",
  "Insert Link",
  "Access Key",
  "Data Lake",
  "Background Check",
  "Queue Handler",
  "Media Player",
  "Service Worker",
  "Screen Reader",
  "Release Stage",
  "Unit Price",
  "Current Day",
  "Notification Bell",
  "Video Frame",
  "File Block",
  "Open Port",
  "Traffic Light",
  "Daily Rate",
  "Work Order",
  "Stack Trace",
  "New Line",
];

const given =
  "André Nina Eli Aria Yusuf Olga Mia Sam Hasan Seán Pia Ina Omar Omaro Noah Ida Lukas Lena Kamil Ola Sigrid Ali Ato Maya".split(
    " ",
  );

const formats = {
  button: '<button type="submit">@</button>',
  menu: '{"menu":"@","active":true}',
  trace: 'HandlerError("@")\n    at main (index.ts:8:2)',
  change: "- label: @\n+ label: Default",
  log: 'WARN message="@" code=503',
  ticket: "Issue 2149 assigned to @.",
  turn: "[11:24:28] @: sent.",
  csv: 'id,description,status\r\n11,"@",ok',
};

const joiner = (count: number) => {
  const lines = Array.from({ length: count }, (_, index) => {
    const shard = String.fromCharCode(97 + Math.floor(index / 26), 97 + (index % 26));
    return (
      "DEBUG flush shard_" + shard + " batch=" + index + " result=OK elapsed=" + (index + 41) + "ms"
    );
  });
  return ["", ...lines, ""].join("\n");
};

const targets = (label: string, surname: string) => [
  { text: label, kind: "control" },
  { text: "Imani " + surname, kind: "person" },
  { text: label + " GmbH", kind: "org" },
  { text: "Imani Hadley", kind: "person" },
];

const casesFor = (format: keyof typeof formats, index: number, padding: number) => {
  const template = formats[format];
  const start = template.indexOf("@");
  const label = labels[index]!;
  const surname = label.split(" ")[1]!;
  const gap = joiner(padding);
  const rows: PrecisionCase[] = [];
  for (const [variant, target] of targets(label, surname).entries()) {
    const first = template.replace("@", target.text);
    const span = { start, end: start + target.text.length };
    for (const [arm, name] of [given[index] + " Moreno", given[index] + " " + surname].entries()) {
      const id = [format, index, padding, variant, arm].join("/");
      const prefix = first + gap + 'INFO full_name="';
      const input = prefix + name + '" state=ACTIVE';
      const row: PrecisionCase = { input, id, format, gold: [], controls: [] };
      if (target.kind === "control") row.controls.push(span);
      else row.gold.push({ ...span, type: target.kind });
      row.gold.push({ type: "person", start: prefix.length, end: prefix.length + name.length });
      rows.push(row);
    }
  }
  return rows;
};

export const distanceCases = () => {
  const formatsList = Object.keys(formats) as (keyof typeof formats)[];
  return formatsList.flatMap((format) =>
    labels.flatMap((_, index) => [0, 24, 72].flatMap((count) => casesFor(format, index, count))),
  );
};
