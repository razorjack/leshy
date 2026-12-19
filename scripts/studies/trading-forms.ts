import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: [
    "Service Client",
    "System Server",
    "Default User",
    "Test System",
    "Client Admin",
    "System Admin",
    "User Service",
    "Service Client Team",
    "North Basin",
    "River Rise",
    "Moon Bridge",
    "Fast Parcel",
    "Control Group",
    "Red Harbor",
    "Release Manager",
    "Open Folder",
  ],
  confirm: [
    "Test Client",
    "Service System",
    "Default Server",
    "Test User",
    "Service Admin",
    "System Client",
    "Client Service",
    "System User Tools",
    "Blue Harbor",
    "Little Shore",
    "Canyon Pine",
    "South Grove",
    "Snow Group",
    "Sea Breeze",
    "Queue Processor",
    "Save Settings",
  ],
};

const frames = {
  explore: [
    'actor="@"',
    "From: @\nSubject: Job",
    "reviewer: @",
    "08:12 @: Routing request",
    "LOG on behalf of @",
  ],
  confirm: [
    '{"owner":"@"}',
    "To: @\r\nSubject: Alert",
    "<author>@</author>",
    "[10:02] @: Done.",
    "Ticket transferred to @.",
  ],
};

type Split = keyof typeof frames;
const forms = ["GmbH", "gmbh", "GMBH", "GbR", "gbr", "GBR", "LLC", "Ltd"];

const render = (split: Split, index: number, layout: number, form: string) => {
  const label = vocabulary[split][index]!;
  const frame = frames[split][layout]!;
  const values = [label, label.toUpperCase(), label.toLowerCase(), label.replaceAll(" ", "  ")];
  const unrelated = split === "explore" ? "Garden East" : "Lime Meadow";
  const rows: PrecisionCase[] = [];
  for (const [style, display] of [...values, label, label].entries()) {
    const trading = style < values.length;
    const company = (trading ? label : unrelated) + " " + form;
    const clean = style === values.length + 1;
    const info =
      split === "explore" ? 'company="' + company + '"' : JSON.stringify({ organization: company });
    const body = frame.replace("@", display);
    const first = split === "confirm";
    const prefix = first && !clean ? info + "\r\n" : "";
    const input = prefix + body + (!first && !clean ? "\n" + info : "");
    const start = prefix.length + frame.indexOf("@");
    const end = start + display.length;
    const gold: PrecisionCase["gold"] = [];
    const controls = [];
    if (trading) gold.push({ start, end, type: "org" });
    else controls.push({ start, end });
    if (!clean) {
      const offset = input.indexOf(company);
      gold.push({ start: offset, end: offset + company.length, type: "org" });
    }
    gold.sort((a, b) => a.start - b.start);
    const id = [split, index, layout, form, style].join("/");
    if (!clean || form === forms[0])
      rows.push({ id, format: clean ? "control" : form, input, gold, controls });
  }
  return rows;
};

export const tradingFormCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const index of vocabulary[split].keys())
    for (const layout of frames[split].keys())
      for (const form of forms) rows.push(...render(split, index, layout, form));
  return rows;
};
