import type { Case } from "../climb/data.ts";

const subjects = [
  ["Malin Bergström", "Read Replica"],
  ["Iñigo Varela", "Swap Buffers"],
  ["Trần Quỳnh", "Reload Window"],
  ["Jānis Ozoliņš", "Stream Monitor"],
  ["Karin Lõhmus", "Review Updates"],
  ["Ғалия Әли", "Thread Inspector"],
  ["Zofia Grzybek", "Rerun Task"],
  ["Münire Aksoy", "Show Branches"],
  ["Aron Novotný", "Back Pressure"],
  ["Łukasz Zięba", "Depth Limit"],
  ["الينا حسن", "Storage Usage"],
  ["Agnes Håkansson", "Colour Picker"],
  ["Mārtiņš Liepa", "Refresh Index"],
  ["Émilie Parent", "Session List"],
  ["Evelin Saarmäe", "Worker Capacity"],
  ["Sơn Bùi", "Fetch Changes"],
] as const;
const phases = ["dispatch", "stage", "check", "collect", "finish", "replay"];
const tasks = ["bundle", "metadata", "snapshot", "artifact", "manifest"];

// Visit each phase and task combination once. No two filler lines
// become the same template when the engine normalizes digit runs.
const log = (index: number) =>
  Array.from({ length: 30 }, (_, i) => {
    const phase = phases[(i + index) % phases.length]!;
    const task = tasks[(i + index * 2) % tasks.length]!;
    return (
      "[runner] " +
      phase +
      " " +
      task +
      " part=" +
      (index + 2) +
      " elapsed=" +
      (i * 7 + index + 1) +
      "ms"
    );
  });
const layouts = [
  [
    "debug",
    "warn: previous approver was @ (step expired)",
    "warn: previous command was @ (step expired)",
  ],
  [
    "dialogue",
    "[triage] @ » can you reproduce this locally?",
    "[actions] @ » unavailable in offline mode",
  ],
  [
    "entry",
    'metadata: { submittedBy: "@", urgent: false }',
    'metadata: { menuItem: "@", pinned: false }',
  ],
] as const;

export const variableLogs = () => {
  const rows: Case[] = [];
  for (const [index, pair] of subjects.entries()) {
    const lines = log(index);
    for (const [format, positive, clean] of layouts) {
      for (const line of [7, 24]) {
        for (const [role, text] of pair.entries()) {
          for (const style of ["plain", "color"]) {
            const value = style === "plain" ? text : "\x1b[1;34m" + text + "\x1b[0m";
            const record = (role === 0 ? positive : clean).replace("@", value);
            const input = [...lines.slice(0, line), record, ...lines.slice(line)].join("\n");
            const start = input.indexOf(text);
            const gold = role === 0 ? [{ start, end: start + text.length, type: "person" }] : [];
            const id = [format, index, line, role, style].join("/");
            rows.push({ id, input, format: format + "-" + style, gold });
          }
        }
      }
    }
  }
  return rows;
};
