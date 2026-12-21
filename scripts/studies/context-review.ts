import { sgrPattern } from "../../src/core/detect/terminalStyle.ts";
import { csv, type Pass } from "./context-report.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import type { Case } from "../climb/data.ts";

const totals = () => ({
  valid: 0,
  clean: 0,
  misses: 0,
  missDocuments: 0,
  flagged: 0,
  onClean: 0,
  flags: 0,
  nearWhole: 0,
  overlapWhole: 0,
  fullWhole: 0,
  offTarget: 0,
});
const strategies = ["line", "nearby", "either", "both"] as const;
type Strategy = (typeof strategies)[number];
const commands = new RegExp("\x1b" + sgrPattern, "g");
type Ranges = DesktopOutcome["ranges"];

export const reviewWords = (input: string, baseline: Ranges, line: Ranges, nearby: Ranges) => {
  const visible = input.replace(commands, (m) => " ".repeat(m.length));
  const mask = new Uint8Array(input.length);
  for (const [i, ranges] of [baseline, line, nearby].entries()) {
    for (const [a, b] of ranges) {
      for (let j = a; j < b; j++) mask[j] = mask[j]! | (1 << i);
    }
  }
  const flags: Record<Strategy, number[][]> = { line: [], nearby: [], either: [], both: [] };
  for (const match of visible.matchAll(/[\p{L}\p{N}]+/gu)) {
    const at: Record<Strategy, number[]> = { line: [], nearby: [], either: [], both: [] };
    for (let i = match.index; i < match.index + match[0].length; i++) {
      const code = mask[i]!;
      if (code & 1) continue;
      if (code & 2) at.line.push(i);
      if (code & 4) at.nearby.push(i);
      if (code & 6) at.either.push(i);
      if (code === 6) at.both.push(i);
    }
    for (const key of strategies) if (at[key].length) flags[key].push(at[key]);
  }
  return flags;
};

const measure = (
  row: Case,
  outcome: DesktopOutcome,
  flags: number[][],
  n: ReturnType<typeof totals>,
) => {
  n.valid++;
  const clean = row.gold.length === 0;
  n.clean += Number(clean);
  n.misses += outcome.wholeIndexes.length;
  n.missDocuments += Number(outcome.whole > 0);
  if (!flags.length) return;
  n.flagged++;
  n.onClean += Number(clean);
  n.flags += flags.length;
  n.nearWhole += outcome.wholeIndexes.length;
  const target = new Set(flags.flat());
  for (const j of outcome.wholeIndexes) {
    const mark = row.gold[j]!;
    const content = row.input
      .slice(mark.start, mark.end)
      .replace(commands, (m) => " ".repeat(m.length));
    const letters = Array.from(content.matchAll(/[\p{L}\p{N}]/gu), (m) => mark.start + m.index);
    if (!letters.length) throw Error("Empty target");
    n.overlapWhole += Number(letters.some((i) => target.has(i)));
    n.fullWhole += Number(letters.every((i) => target.has(i)));
  }
  n.offTarget += flags.filter(
    (offsets) => !row.gold.some((m) => offsets.some((i) => m.start <= i && i < m.end)),
  ).length;
};

const report = (raw: Pass, line: Pass, nearby: Pass) => {
  if (
    !["native", "nym-cache"].includes(raw.model) ||
    line.model !== "nym-context" ||
    nearby.model !== "nym-nearby"
  )
    throw Error("Supply trial 147, line and neighboring-line results");
  const rows = desktopCases(raw.suite);
  const a = desktopReport(rows, raw, line);
  const b = desktopReport(rows, raw, nearby);
  if (a.baseline.errors || a.candidate.errors || b.candidate.errors) throw Error("Missing results");
  const stats = { line: totals(), nearby: totals(), either: totals(), both: totals() };
  for (const [i, row] of rows.entries()) {
    const x = raw.records[i]!,
      y = line.records[i]!,
      z = nearby.records[i]!;
    if ([x, y, z].some((o) => o.violations || o.nested)) continue;
    const words = reviewWords(row.input, x.ranges, y.ranges, z.ranges);
    for (const key of strategies) measure(row, x, words[key], stats[key]);
  }
  return strategies.map((strategy) => {
    const n = stats[strategy];
    return {
      suite: raw.suite,
      strategy,
      documents: rows.length,
      ...n,
      randomDocumentMisses: ((n.misses * n.flagged) / n.valid).toFixed(2),
    };
  });
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 3) throw Error("Expected triples of pass files");
  const rows = [];
  for (let i = 0; i < files.length; i += 3)
    rows.push(
      ...report(
        readDesktopPass(files[i]!),
        readDesktopPass(files[i + 1]!),
        readDesktopPass(files[i + 2]!),
      ),
    );
  csv(rows);
}
