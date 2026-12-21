import type { Case } from "../climb/data.ts";

// The same spelling denotes a supplier or a technical control. Each pair
// keeps the literal fixed and changes only the evidence for its role.
const names = [
  "Signal Flow",
  "Load Balancer",
  "Terminal Window",
  "Patch Notes",
  "Thread Pool",
  "Backup Plan",
  "Event Store",
  "Grid Engine",
  "Task Manager",
  "Runtime Tools",
  "Pixel Studio",
  "Data Bridge",
  "Will Grant",
  "Grace Field",
  "Mark Lane",
  "Rose Page",
  "Bill Gateson",
  "Summer Park",
  "Cloud Harbor",
  "Window Service",
  "Open Archive",
  "Bright Path",
  "Batch Jobs",
  "Memory Map",
];
const pairs = [
  ["Our contractor ~: invoice overdue", "Toolbar entry ~: shortcut unavailable"],
  ["~: the customer renewed yesterday", "~: the toggle is greyed out"],
  ['audit.vendorLegalName = "~"', 'audit.commandCaption = "~"'],
  ["Repro supplied by ~ yesterday", "Repro generated with ~ yesterday"],
  ["The bill lists ~ as the beneficiary.", "The menu lists ~ as the default."],
  ["Kunde ~ hat den Beleg angefordert.", "Funktion ~ wurde deaktiviert."],
  ["Invoice issued to [~]", "Cannot open [~]"],
  ["Le bénéficiaire est ~.", "La commande est ~."],
];
const paint = (value: string) => "\x1b[38;5;172m" + value + "\x1b[0m";

export const challenge = (): Case[] => {
  const rows: Case[] = [];
  for (const [i, name] of names.entries()) {
    for (const [j, pair] of pairs.entries()) {
      for (const [side, pattern] of pair.entries()) {
        const [first, second] = name.split(" ") as [string, string];
        const layouts = {
          plain: name,
          block: name,
          target: paint(name),
          split: paint(first) + " " + paint(second),
        };
        for (const [format, value] of Object.entries(layouts)) {
          const line = pattern.replace("~", value);
          const input = format === "block" ? paint(line) : line;
          const parts = format === "split" ? [first, second] : [name];
          let cursor = 0;
          const gold = side
            ? []
            : parts.map((part) => {
                const start = input.indexOf(part, cursor);
                if (start < 0) throw Error("Lost challenge value");
                cursor = start + part.length;
                return { start, end: cursor, type: i >= 12 && i < 18 ? "person" : "org" };
              });
          rows.push({ input, format, gold, id: [i, j, side, format].join("/") });
        }
      }
    }
  }
  return rows;
};
