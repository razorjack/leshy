import type { Case } from "../climb/data.ts";
import { shiftSubjects } from "./shift.ts";

export const lineRevisions = ["original", "header", "single", "batch", "undo"] as const;
const tools = [
  "Task Monitor",
  "Save Settings",
  "Load Project",
  "Reset View",
  "Export Data",
  "Network Panel",
  "View Report",
  "Session Manager",
];

export const lineEdits = () => {
  const rows: Case[] = [];
  for (const [index, pair] of shiftSubjects.entries()) {
    for (const [role, value] of pair.entries()) {
      for (const position of ["eighth", "ninth"]) {
        for (const format of lineRevisions) {
          const original = format === "original" || format === "undo";
          const header = "trace id=" + index + " shard=" + (original ? 1 : 2);
          const batch = format === "batch";
          const log = tools.map((label, i) => {
            const text = position === "eighth" && i === 7 ? label.toLowerCase() : label;
            let tick = 10;
            if (format === "single" && !i) tick = 11;
            if (batch) tick = 12;
            return "debug " + (i + 1) + " | " + text + " | tick=" + tick;
          });
          const target =
            (batch ? "12" : "10") +
            (role ? " [actions] " : " [triage] ") +
            "\x1b[34m" +
            value +
            "\x1b[0m » pending";
          const input = [header, ...log, target].join("\n");
          const start = input.lastIndexOf(value);
          const gold = role ? [] : [{ start, end: start + value.length, type: "person" }];
          rows.push({ input, format, gold, id: [index, role, position, format].join("/") });
        }
      }
    }
  }
  return rows;
};
