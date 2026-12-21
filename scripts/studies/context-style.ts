/// <reference types="node" />
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { scrub } from "../../src/core/engine.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { modelView } from "./style-projection.ts";
import { desktopNym } from "./nym-config.ts";
import { pairedBatches } from "./desktop-replay.ts";
import { compareMappings } from "./line-mappings.ts";
import { csv } from "./context-report.ts";

// Isolate the punctuation check on an ignored copy of the engine.
// The source text, syntax ranges and predictions stay unchanged.
const variant = async (): Promise<typeof scrub> => {
  const dir = mkdtempSync(".benchmark/style-noise-");
  cpSync("src/core", dir + "/core", { recursive: true });
  const file = dir + "/core/detect/semanticNoise.ts";
  const code = readFileSync(file, "utf8");
  const needle = "<>]/.test(text)) return true;";
  if (code.split(needle).length !== 2) throw Error("Punctuation check changed");
  const altered = code.replace(needle, '<>]/.test(text.replace(sgr,""))) return true;');
  writeFileSync(
    file,
    'import {sgrPattern} from "./terminalStyle.ts";\nconst sgr=new RegExp("\\x1b"+sgrPattern,"g");\n' +
      altered,
  );
  return (await import(pathToFileURL(dir + "/core/engine.ts").href)).scrub;
};
const [suite, ...files] = process.argv.slice(2);
if (!suite || !["shift", "incidents", "independent", "sealed"].includes(suite))
  throw Error("Expected paired style suite");
const rows = desktopCases(suite);
const byInput = new Map(rows.map((r, i) => [r.input, i]));
const pairs = rows.flatMap((row, i) => {
  const visible = modelView(row.input);
  if (visible.text === row.input) return [];
  const plain = byInput.get(visible.text);
  if (plain === undefined && suite === "incidents" && row.format === "inspect") return [];
  if (plain === undefined) throw Error("Unmatched input " + row.id);
  return [{ row, i, plain, visible }];
});
const subset = pairs.map((p) => p.row);
const corpus = digest(subset);
const alternate = await variant();
const dev = files.length === 1 ? Array.from(pairedBatches(files[0]!, rows)) : undefined;
const report = [];
const settings = ["raw", "relaxed", "projected", "both"] as const;
for (const model of ["gliner", "nym"] as const) {
  const index = model === "gliner" ? 0 : 1;
  const file = files[index]!;
  const worker = dev ? undefined : readDesktopPass(file);
  const load = () => {
    if (dev) return dev.map((batch) => batch[index]);
    const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
      trace: Prediction[][];
      traceDigest: string;
    };
    if (
      worker?.corpus !== digest(rows) ||
      worker.model !== model + "-trace" ||
      digest(trace) !== traceDigest
    )
      throw Error("Invalid trace");
    return trace;
  };
  const preds = load();
  if (preds.length !== rows.length || preds.some((p) => !p)) throw Error("Incomplete predictions");
  const nym = desktopNym({});
  const config = model === "gliner" ? resolveConfig() : nym.config;
  const selected = rows.map(({ input }, i) => {
    const spans = restore(input, preds[i]!);
    return model === "gliner" ? spans : nym.select(input, spans);
  });
  const records: Record<string, DesktopOutcome[]> = {
    raw: [],
    relaxed: [],
    projected: [],
    both: [],
  };
  const mappings: Record<"raw" | "projected" | "combined", ReturnType<typeof compareMappings>>[] =
    [];
  for (const { row, i, plain, visible } of pairs) {
    const spans = selected[i]!,
      projected = selected[plain]!.map(visible.project);
    const read = async (key: (typeof settings)[number]) => {
      const list = key === "raw" || key === "relaxed" ? spans : projected;
      const run = key === "relaxed" || key === "both" ? alternate : scrub;
      const result = await run(row.input, { config, semantic: async () => list });
      if (styles(result.output) !== styles(row.input)) throw Error("Style altered at " + row.id);
      const record = desktopOutcome(row, result);
      records[key]!.push(record);
      if (worker && key === "raw" && digest(record) !== digest(worker.records[i]))
        throw Error("Changed reference " + row.id);
      return result.replacements;
    };
    const raw = await read("raw"),
      relaxed = await read("relaxed"),
      prior = await read("projected"),
      both = await read("both");
    mappings.push({
      raw: compareMappings(raw, relaxed),
      projected: compareMappings(prior, both),
      combined: compareMappings(raw, both),
    });
  }
  const groups = new Set(["all", ...subset.map((row) => row.format)]);
  for (const group of groups) {
    const ids = subset.flatMap((row, i) => (group === "all" || row.format === group ? [i] : []));
    const cases = ids.map((i) => subset[i]!);
    const pass = (key: string) => {
      const results = ids.map((i) => records[key]![i]!);
      return {
        model: key,
        records: results,
        outputs: digest(results.map((r) => r.output)),
        corpus: digest(cases),
        suite,
      };
    };
    for (const [from, to, change] of [
      ["raw", "relaxed", "raw"],
      ["projected", "both", "projected"],
      ["raw", "both", "combined"],
    ] as const) {
      const result = desktopReport(cases, pass(from), pass(to));
      const before = result.baseline,
        after = result.candidate;
      const diffs = ids.map((i) => mappings[i]![change]);
      report.push({
        suite,
        model,
        group,
        from,
        to,
        documents: cases.length,
        invalidBefore: before.invalid,
        invalidAfter: after.invalid,
        wholeBefore: before.whole,
        wholeAfter: after.whole,
        partialBefore: before.partial,
        partialAfter: after.partial,
        alarmsBefore: before.alarms,
        alarmsAfter: after.alarms,
        ...result.delta,
        sameRangeChanged: diffs.reduce((sum, m) => sum + m.sameRangeChanged, 0),
        rangeLoss: diffs.reduce((sum, m) => sum + m.lostCoverage, 0),
        corpus,
      });
    }
  }
}
csv(report);
