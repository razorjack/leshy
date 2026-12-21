/// <reference types="node" />
import { readFileSync } from "node:fs";
import { desktopCases } from "./desktop-choice.ts";
import { readDesktopPass } from "./desktop-report.ts";
import { digest } from "../climb/score.ts";
import type { Prediction } from "../climb/evaluate.ts";
import { csv } from "./context-report.ts";
import type { ContextRecord } from "./context-logits.ts";

const totals = () => ({
  mentions: 0,
  valid: 0,
  whole: 0,
  anyIdentityWinner: 0,
  outsideBest: 0,
  roleHigher: 0,
  below001: 0,
  below01: 0,
  below10: 0,
  localExact: 0,
  localTyped: 0,
  localFull: 0,
  localInvalid: 0,
});
const coordinates = (list: Prediction[]) =>
  list.map(({ start, end, detector, type }) => [start, end, detector, type]);

const report = (file: string, native: string, traceFile: string) => {
  const pass = readDesktopPass(traceFile),
    baseline = readDesktopPass(native);
  if (pass.model !== "nym-trace" || !["context-pilot", "context-transfer"].includes(pass.suite))
    throw Error("Expected Nym context trace");
  const rows = desktopCases(pass.suite);
  const [header, ...lines] = readFileSync(file, "utf8").trimEnd().split("\n");
  const { labels, corpus } = JSON.parse(header!) as { labels: string[]; corpus: string };
  const { trace, traceDigest } = JSON.parse(readFileSync(traceFile, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (
    digest(rows) !== corpus ||
    baseline.corpus !== corpus ||
    pass.corpus !== corpus ||
    lines.length !== rows.length ||
    trace.length !== rows.length ||
    digest(trace) !== traceDigest
  )
    throw Error("Inputs changed");
  const groups = new Map<string, ReturnType<typeof totals>>();
  let alone = -1,
    changedScores = 0,
    changedCoordinates = 0,
    changedRecords = 0;
  for (const [i, row] of rows.entries()) {
    const { adapter, votes, id } = JSON.parse(lines[i]!) as ContextRecord;
    if (digest(row.input) !== id) throw Error("Different vote order");
    const worker = trace[i]!;
    changedCoordinates += Number(digest(coordinates(adapter)) !== digest(coordinates(worker)));
    changedScores += Number(
      digest(adapter.map((s) => s.score)) !== digest(worker.map((s) => s.score)),
    );
    const outcome = pass.records[i]!;
    changedRecords += Number(digest(outcome) !== digest(baseline.records[i]));
    if (row.format === "alone") alone = i;
    const mark = row.gold[0];
    if (!mark) continue;
    if (!row.input.includes(rows[alone]!.input)) throw Error("Missing standalone line");
    const relevant = votes.filter(([a, b]) => a < mark.end && b > mark.start);
    if (!relevant.length) throw Error("No aligned token");
    const best = relevant.reduce((l, r) => (r[4] + r[5] > l[4] + l[5] ? r : l));
    const mass = best[4] + best[5];
    const local = rows[alone]!.gold[0]!;
    const exact = trace[alone]!.filter((s) => s.start === local.start && s.end === local.end);
    const line = pass.records[alone]!;
    const length = row.format.split("-")[0]!;
    for (const group of ["all", mark.type, length, mark.type + "-" + length]) {
      const n = groups.get(group) ?? totals();
      groups.set(group, n);
      n.mentions++;
      if (outcome.violations || outcome.nested) continue;
      n.valid++;
      if (!outcome.whole) continue;
      n.whole++;
      n.anyIdentityWinner += Number(
        relevant.some((v) => /^[BI]-(COMPANY_NAME|GIVEN_NAME|SURNAME)$/.test(labels[v[2]]!)),
      );
      n.outsideBest += Number(labels[best[2]] === "O");
      n.roleHigher += Number(mark.type === "person" ? best[4] > best[5] : best[5] > best[4]);
      n.below001 += Number(mass < 0.001);
      n.below01 += Number(mass < 0.01);
      n.below10 += Number(mass < 0.1);
      n.localExact += Number(exact.length > 0);
      n.localTyped += Number(exact.some((s) => s.type === mark.type));
      n.localInvalid += Number(Boolean(line.violations || line.nested));
      n.localFull += Number(!line.violations && !line.nested && !line.unsafeDocuments);
    }
  }
  return Array.from(groups, ([group, n]) => ({
    suite: pass.suite,
    group,
    records: rows.length,
    changedCoordinates,
    changedScores,
    changedRecords,
    ...n,
  }));
};
const [file, native, trace] = process.argv.slice(2);
if (!file || !native || !trace)
  throw Error("Expected token ledger, native results and Electron trace");
csv(report(file, native, trace));
