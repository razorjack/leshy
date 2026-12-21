/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, writeFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";

const surnames = ["Kowalska", "Larsen", "Abadi", "Costa", "Qadir", "Nowak", "Sato", "Tran"];
const first = ["Marta", "Nils", "Maryam", "Marco", "Lin", "Fatima", "Kana", "Leila"];
const pairs = [
  ["same", "analyst | ~ | idle\nanalyst | ~ | ready"],
  ["plus", "review | ~ + @\nreview | @ + ~"],
  ["reverse", "review + @ | ~\nreview + ~ | @"],
  ["box", "│ ~ │ ok\n+ ~ + retry"],
  ["two", "review | ~ | ok\nreview | @ | idle"],
  ["initial", "review | ~ | ok\nreview | ^ | idle"],
  ["mixed", "review | ~ | ok\nassigned: ~"],
  ["single", "review | ~ | ok\nstatus | retry | idle"],
] as const;
export const repeatCases = (): Case[] => {
  const rows: Case[] = [];
  for (const [frame, template] of pairs)
    for (const [i, given] of first.entries())
      for (const [j, last] of surnames.entries()) {
        const name = given + " " + last;
        const second = first[(i + 1) % first.length] + " " + surnames[(j + 1) % surnames.length];
        const gold: Case["gold"] = [];
        let input = "\x1b[36m";
        for (const c of template) {
          if (!["~", "@", "^"].includes(c)) {
            input += c;
            continue;
          }
          let value = name;
          if (c === "@") value = second;
          if (c === "^") value = given;
          gold.push({ start: input.length, end: input.length + value.length, type: "person" });
          input += value;
        }
        input += "\x1b[0m";
        rows.push({ input, format: frame, id: [frame, i, j].join("/"), gold });
      }
  return rows;
};
if (import.meta.main) {
  const file = process.argv[2];
  assert(file);
  const rows = repeatCases();
  assert.equal(new Set(rows.map((r) => r.input)).size, rows.length);
  console.log(rows.length, digest(rows));
  writeFileSync(file, "", { flag: "wx" });
  const model = await loadPaired();
  try {
    for (const [i, row] of rows.entries()) {
      const output = await model.pair(row.input);
      appendFileSync(file, JSON.stringify({ i, input: digest(row.input), ...output }) + "\n");
    }
  } finally {
    await model.release();
  }
}
