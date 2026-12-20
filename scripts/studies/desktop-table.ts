/// <reference types="node" />
import { desktopCases } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

const args = process.argv.slice(2);
if (!args.length || args.length % 3)
  throw Error("Supply one or more label, before and after triples");

const prefix = (name: string, counts: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(counts).map(([field, count]) => [
      name + field[0]!.toUpperCase() + field.slice(1),
      count,
    ]),
  );

for (let i = 0; i < args.length; i += 3) {
  const comparison = args[i]!;
  if (!/^[a-z0-9-]+$/.test(comparison)) throw Error("Invalid label");
  const a = readDesktopPass(args[i + 1]!);
  const b = readDesktopPass(args[i + 2]!);
  const report = desktopReport(desktopCases(a.suite), a, b);
  const row = {
    comparison,
    suite: a.suite,
    documents: report.documents,
    ...prefix("before", report.baseline),
    ...prefix("after", report.candidate),
    ...report.delta,
    corpus: report.corpus,
    beforePredictions: a.predictions ?? "",
    afterPredictions: b.predictions ?? "",
    beforeOutputs: a.outputs,
    afterOutputs: b.outputs,
  };
  if (!i) console.log(Object.keys(row).join(","));
  console.log(Object.values(row).join(","));
}
