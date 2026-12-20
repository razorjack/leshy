/// <reference types="node" />
import { readFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { reviewCutoff, type suggestion } from "./soft-evidence.ts";
import { styleSequences } from "./terminal-score.ts";

type Point = ReturnType<typeof suggestion>;
type Word = { start: number; end: number };
const spaces = (text: string, a: number, b: number) => a <= b && /^[ \t]*$/.test(text.slice(a, b));

// Blank replaced ranges and styling without moving the remaining letters.
// A replacement can split a word. The remaining piece is still a candidate.
export const neighbor = (input: string, ranges: DesktopOutcome["ranges"]): Word | undefined => {
  const units = input.split("");
  for (const [a, b] of ranges) units.fill(" ", a, b);
  for (const match of styleSequences(input))
    units.fill(" ", match.index, match.index + match[0].length);
  const text = units.join("");
  let best = -1;
  let selected: Word | undefined;
  for (const word of text.matchAll(/\p{L}[\p{L}\p{M}]*/gu)) {
    const start = word.index,
      end = start + word[0].length;
    const adjacent = ranges.some(([a, b]) => spaces(text, end, a) || spaces(text, b, start));
    const capital = /^[\p{Lu}\p{Lt}\p{Lo}]/u.test(word[0]);
    const priority = 2 * Number(adjacent) + Number(capital);
    if (priority > best) {
      best = priority;
      selected = { start, end };
    }
  }
  return selected;
};

const locate = (row: Case, result: DesktopOutcome) => {
  const word = neighbor(row.input, result.ranges);
  const touches = (i: number) => {
    const g = row.gold[i]!;
    if (!word) return false;
    return /\p{L}/u.test(row.input.slice(Math.max(word.start, g.start), Math.min(word.end, g.end)));
  };
  if (result.wholeIndexes.some(touches)) return "whole";
  if (result.partialIndexes.some(touches)) return "partial";
  return "other";
};

const compare = (file: string, saved: string) => {
  const pass = readDesktopPass(file);
  const rows = desktopCases(pass.suite);
  const points = JSON.parse(readFileSync(saved, "utf8")) as Point[];
  if (
    !["nym", "nym-cache"].includes(pass.model) ||
    points.length !== rows.length ||
    desktopReport(rows, pass, pass).delta.validPairs !== rows.length
  )
    throw Error("Invalid reference");
  const counts = {
    flags: 0,
    modelWhole: 0,
    wordWhole: 0,
    bothWhole: 0,
    modelPartial: 0,
    wordPartial: 0,
    bothPartial: 0,
    modelOnly: 0,
    wordOnly: 0,
    both: 0,
    neither: 0,
  };
  for (const [i, row] of rows.entries()) {
    const p = points[i]!,
      result = pass.records[i]!;
    if (
      p.id !== digest(row.id) ||
      p.missed !== result.whole > 0 ||
      p.clean !== (row.gold.length === 0) ||
      !Number.isFinite(p.highest)
    )
      throw Error("Wrong review records");
    if (p.highest < reviewCutoff) continue;
    const location = locate(row, result);
    counts.flags++;
    counts.modelWhole += Number(p.located);
    counts.wordWhole += Number(location === "whole");
    counts.bothWhole += Number(location === "whole" && p.located);
    counts.modelPartial += Number(p.partial);
    counts.wordPartial += Number(location === "partial");
    counts.bothPartial += Number(location === "partial" && p.partial);
    const model = p.located || p.partial;
    const word = location !== "other";
    if (model && word) counts.both++;
    else if (model) counts.modelOnly++;
    else if (word) counts.wordOnly++;
    else counts.neither++;
  }
  return { suite: pass.suite, ...counts };
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 2) throw Error("Expected reference and review pairs");
  for (let i = 0; i < files.length; i += 2) {
    const row = compare(files[i]!, files[i + 1]!);
    if (!i) console.log(Object.keys(row).join(","));
    console.log(Object.values(row).join(","));
  }
}
