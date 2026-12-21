/// <reference types="node" />
import { readFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { desktopCases } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { csv } from "./context-report.ts";
import { desktopNym } from "./nym-config.ts";
import { localSpans } from "./local-reading.ts";
import { supplement } from "./reading.ts";

const [file, worker] = process.argv.slice(2);
if (!file || !worker) throw Error("Supply a raw Nym trace and the line worker pass");
const base = readDesktopPass(file),
  line = readDesktopPass(worker);
const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
  trace: Prediction[][];
  traceDigest: string;
};
const rows = desktopCases(base.suite);
const { baseline, candidate } = desktopReport(rows, base, line);
if (
  base.model !== "nym-trace" ||
  line.model !== "nym-line" ||
  !["context-pilot", "context-transfer"].includes(base.suite) ||
  baseline.errors ||
  candidate.errors ||
  digest(trace) !== traceDigest ||
  trace.length !== rows.length
)
  throw Error("Expected paired Nym context results");
const { select } = desktopNym(userConfig);
const reasons = new Map<string, { cases: number; values: Set<string>; cells: Set<string> }>();
let alone = -1;
for (const [i, row] of rows.entries()) {
  if (row.format === "alone") alone = i;
  const before = base.records[i]!,
    after = line.records[i]!;
  const mark = row.gold[0];
  if (mark?.type !== "person" || !before.whole || before.violations || before.nested) continue;
  const input = row.input;
  const raw = select(input, restore(input, trace[i]!));
  const local = await localSpans(input, async (text) => {
    if (text !== rows[alone]!.input) throw Error("Unexpected local sentence");
    return select(text, restore(text, trace[alone]!));
  });
  const exact = local.filter(
    (s) => s.type === "person" && s.start === mark.start && s.end === mark.end,
  );
  const reason = () => {
    if (after.violations || after.nested) return "invalid";
    if (!after.whole) return "recovered";
    if (!exact.length) return "noExactSelected";
    if (exact.every((s) => s.score < 0.8)) return "belowMinimum";
    if (supplement(input, raw, exact, { support: "any", minimum: 0.8 }).length === raw.length)
      return "shapeOrOverlap";
    if (
      supplement(input, raw, exact, { support: "either", minimum: 0.8, unconditional: 0.98 })
        .length === raw.length
    )
      return "unsupported";
    return "proposed";
  };
  const key = reason();
  const entry = reasons.get(key) ?? {
    cases: 0,
    values: new Set<string>(),
    cells: new Set<string>(),
  };
  entry.cases++;
  entry.values.add(input.slice(mark.start, mark.end));
  entry.cells.add(row.id.split("/").slice(0, 3).join("/"));
  reasons.set(key, entry);
}
csv(
  Array.from(reasons, ([reason, r]) => ({
    suite: base.suite,
    reason,
    cases: r.cases,
    values: r.values.size,
    cells: r.cells.size,
  })),
);
