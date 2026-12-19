import type { PrecisionCase } from "./precision.ts";

const examples = {
  development: [
    ["Juniper Orchard LLC", "Alpine Terrace 31", "Maple Avenue", "restarted"],
    ["Finch Paper GmbH", "Beacon Lane 9", "Summer Street", "retry 4"],
    ["Granite Ridge Ltd", "Grove Way 24B", "Station Square", "Updated"],
    ["Lake House Inc.", "Willow Place 8", "Orange Hill", "Build 12"],
    ["Tern Software", "42 Linden Walk", "Garden View", "offline"],
    ["Mica Blue", "17 Peony Drive", "Misty Heights", "Import Failed"],
    ["Cedar Park AG", "Alder Street 5/7", "Forest Path", "Queue 6"],
    ["Peak River Corp.", "River Birch Boulevard 16", "Crescent Bay", "skipped"],
  ],
  transfer: [
    ["Sunrise Harbor SAS", "Kastanienweg 12", "Birch Promenade", "disabled"],
    ["Copper Field S.r.l.", "Chemin Vert 52", "Oak Grove", "attempt 8"],
    ["Swan Circle PLC", "Via Roma 11A", "Elm Gardens", "Pending"],
    ["Olive Tree SA", "Rue du Moulin 43", "Rose Court", "Revision 9"],
    ["Moonlight Press", "34 Golden Meadow", "Jasmine Crescent", "disconnected"],
    ["Stone Wharf", "27 Meadowbrook Road", "Cypress Crossing", "Session Expired"],
    ["Harbor Forge BV", "Nowy Świat 4/6", "Aspen Market", "Stage 2"],
    ["Petal Creek Ltda.", "Baker Place 26", "Walnut Lane", "cancelled"],
  ],
} as const;

const layouts = {
  equal: "$=@",
  padded: "  $ = @  ",
  colon: "$: @",
  spaced: "trace=3 $=@ state=ok",
  pipe: "INFO | $=@ | ready",
  quote: '$="@"',
  nested: "details=\r\n  $=@\r\nseq=17",
  elided: "log: $=@, count=8",
};

type Split = keyof typeof examples;
const fieldExamples = (split: Split, index: number) => {
  const [business, location, road, tail] = examples[split][index]!;
  const keys =
    split === "development"
      ? ["company", "address", "street"]
      : ["organization", "address", "street"];
  return [business, location, road].map((value, i) => ({
    value,
    key: keys[i]!,
    type: ["org", "address", "street"][i]!,
    tail,
  }));
};

const readings = (value: string, tail: string) => {
  const head = value.split(" ")[0]!;
  return [
    { role: "whole", marked: value, rest: "" },
    { role: "suffix", marked: head, rest: " " + tail },
    { role: "next", marked: head, rest: " trace_id=417" },
    { role: "comment", marked: value, rest: " # " + tail },
    { role: "status", marked: value, rest: " " + tail },
  ];
};

const render = (split: Split, index: number) => {
  const rows: PrecisionCase[] = [];
  for (const { value, key, type, tail } of fieldExamples(split, index)) {
    for (const [layout, template] of Object.entries(layouts)) {
      const pattern = template.replace("$", key);
      const start = pattern.indexOf("@");
      for (const [style, spelling] of [value, value.toLowerCase(), value.toUpperCase()].entries()) {
        for (const { role, marked, rest } of readings(spelling, tail)) {
          if (layout === "quote" && rest) continue;
          const input = pattern.replace("@", marked + rest);
          const end = start + marked.length;
          rows.push({
            id: [split, index, type, layout, style, role].join("/"),
            input,
            format: type + "/" + role,
            gold: [{ start, end, type }],
            controls: [
              { start: 0, end: start },
              { start: end, end: input.length },
            ],
          });
        }
      }
    }
  }
  return rows;
};

export const bareLines = (split: Split) => {
  const rows = examples[split].flatMap((_, index) => render(split, index));
  // Changing the case of a leading house number leaves the short control unchanged.
  return [...new Map(rows.map((row) => [row.input, row])).values()];
};
