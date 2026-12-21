import type { Case } from "../climb/data.ts";

const vocabulary = {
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
const roles = {
  person: ["person", "preset"],
  org: ["company", "palette"],
} as const;
const frames = [
  "We selected @ in the list.",
  "Please confirm @ before continuing.",
  "The entry for @ is missing.",
  "The default is @ today.",
  "I cannot find @ anywhere.",
  "It works with @ again.",
];
const positions = ["inline", "above", "below", "distant"] as const;
const gap = Array.from({ length: 8 }, (_, i) => "debug wait tick=" + i).join("\n");
const present = (cue: string, text: string, position: (typeof positions)[number]) => {
  const hint = "record type: " + cue;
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

export const cueCases = () => {
  const rows: Case[] = [];
  for (const role of ["person", "org"] as const) {
    for (const [i, value] of vocabulary[role].entries()) {
      for (const [j, template] of frames.entries()) {
        for (const position of positions) {
          for (const format of ["plain", "color"] as const) {
            const styled = format === "plain" ? value : "\x1b[35m" + value + "\x1b[39m";
            for (const [side, cue] of roles[role].entries()) {
              const input = present(cue, template.replace("@", styled), position);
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
