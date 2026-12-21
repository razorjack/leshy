import type { Case } from "../climb/data.ts";

const original = {
  person: [
    "Amber Rose",
    "Will Frost",
    "Hazel Wood",
    "Jade Stone",
    "Glen Park",
    "Rose Gold",
    "Robin Hill",
    "Dawn Woods",
    "Autumn Lake",
    "Summer Rain",
    "June Moon",
    "Clay Field",
  ],
  org: [
    "Northern Light",
    "Ocean Mist",
    "Clear Sky",
    "Open Range",
    "Rapid Transit",
    "High Contrast",
    "Midnight Sun",
    "Silver Arrow",
    "Copper Peak",
    "Deep Space",
    "Forest Path",
    "Urban Grid",
  ],
};
const originalRoles = {
  person: ["person", "preset"],
  org: ["company", "palette"],
} as const;
const originalFrames = [
  "We selected @ in the list.",
  "Please confirm @ before continuing.",
  "The entry for @ is missing.",
  "The default is @ today.",
  "I cannot find @ anywhere.",
  "It works with @ again.",
];
const additional = {
  person: [
    "Daisy Green",
    "Pearl White",
    "Miles West",
    "April Bloom",
    "Finn Stone",
    "Olive Grey",
    "May Rivers",
    "Jasper North",
    "Faith Hope",
    "Lily Snow",
    "Forest Hill",
    "Jasmine Bell",
  ],
  org: [
    "Harbor Light",
    "Granite Bay",
    "East Wind",
    "Cross Country",
    "Snow Drift",
    "Star Trail",
    "Bright Future",
    "White Pine",
    "Horizon Line",
    "Pacific Wave",
    "Canyon View",
    "Spring Meadow",
  ],
};
const additionalRoles = {
  person: ["employee", "template"],
  org: ["supplier", "workflow"],
} as const;
const additionalFrames = [
  "I picked @ during setup.",
  "Where did @ go?",
  "The import skipped @ last night.",
  "This should show @ instead.",
  "Can we use @ here?",
  "Nothing changed for @ yesterday.",
];
const positions = ["inline", "above", "below", "distant"] as const;
const gap = Array.from({ length: 8 }, (_, i) => "debug wait tick=" + i).join("\n");
const present = (hint: string, text: string, position: (typeof positions)[number]) => {
  switch (position) {
    case "inline":
      return [gap, hint + " | " + text].join("\n");
    case "above":
      return [gap, hint, text].join("\n");
    case "below":
      return [gap, text, hint].join("\n");
    case "distant":
      return [hint, gap, text].join("\n");
  }
};

export const cueCases = (followup = false) => {
  const vocabulary = followup ? additional : original;
  const roles = followup ? additionalRoles : originalRoles;
  const frames = followup ? additionalFrames : originalFrames;
  const label = followup ? "kind=" : "record type: ";
  const rows: Case[] = [];
  for (const role of ["person", "org"] as const) {
    for (const [i, value] of vocabulary[role].entries()) {
      for (const [j, template] of frames.entries()) {
        for (const position of positions) {
          for (const format of ["plain", "color"] as const) {
            const styled = format === "plain" ? value : "\x1b[35m" + value + "\x1b[39m";
            for (const [side, cue] of roles[role].entries()) {
              const input = present(label + cue, template.replace("@", styled), position);
              const start = input.indexOf(value);
              const gold = side ? [] : [{ start, end: start + value.length, type: role }];
              rows.push({
                id: [role, i, j, position, format, side].join("/"),
                input,
                format,
                gold,
              });
            }
          }
        }
      }
    }
  }
  return rows;
};
