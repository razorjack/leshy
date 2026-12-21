/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { digest } from "../climb/score.ts";
import { restore } from "../climb/evaluate.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymSmall } from "../climb/predict.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { localSpans } from "./local-reading.ts";
import { supplement } from "./reading.ts";
import { modelView } from "./style-projection.ts";
import type { ContextRecord } from "./context-logits.ts";
import { inProse, supportedReading, supportedSpans, type Support } from "./context-reading.ts";
import { csv } from "./context-report.ts";

const trialGrid = () => {
  const grid = new Map<string, Support>();
  for (const minimum of [0.5, 0.8, 0.95, 0.99]) {
    for (const mass of [0, 0.0001, 0.001, 0.01, 0.05, 0.1, 0.25]) {
      for (const overlap of [false, true]) {
        for (const type of ["both", "org", "person"] as const) {
          const key = [type, minimum, mass, Number(overlap)].join("-");
          grid.set(key, { minimum, mass, overlap, type });
        }
      }
    }
  }
  return grid;
};
const [file, prefix, choice, mode] = process.argv.slice(2);
const prose = mode === "prose";
if (!file || !prefix) throw Error("Supply a vote ledger and new output prefix");
const [first, ...lines] = readFileSync(file, "utf8").trimEnd().split("\n");
const { suite, corpus } = JSON.parse(first!) as { suite: string; corpus: string };
const rows = desktopCases(suite);
const grid = trialGrid();
if ((!choice || choice === "grid") && ["independent", "sealed", "context-transfer"].includes(suite))
  throw Error("Choose strategy before regression or transfer");
if (choice && choice !== "grid" && !grid.has(choice)) throw Error("Unknown choice");
if (lines.length !== rows.length || corpus !== digest(rows)) throw Error("Inputs changed");
const plans = choice && choice !== "grid" ? new Map([[choice, grid.get(choice)!]]) : grid;
await verifyWeights("nym-small");
const { select, config } = desktopNym({});
const predict = await nymSmall(1);
const cached = new Map<string, Span[]>();
const read = async (text: string) => {
  if (!cached.has(text)) cached.set(text, select(text, await predict(text)));
  return cached.get(text)!;
};
const results = new Map<string, DesktopOutcome[]>(
  ["native", "line", ...plans.keys()].map((k) => [k, []]),
);
for (const [i, row] of rows.entries()) {
  const { input } = row;
  const { id, adapter, votes } = JSON.parse(lines[i]!) as ContextRecord;
  if (digest(input) !== id) throw Error("Changed order");
  const raw = select(input, restore(input, adapter));
  const visible = modelView(input).text;
  const local = input === visible && !/[\r\n]/.test(input) ? [] : await localSpans(visible, read);
  const line = supplement(input, raw, local, {
    support: "either",
    minimum: 0.8,
    unconditional: 0.98,
  });
  const base = prose ? line : raw;
  const possible = supportedSpans(input, base, local, votes).filter(
    (c) => !prose || inProse(input, c.span),
  );
  const prior = new Map<string, DesktopOutcome>();
  const record = async (name: string, list: Span[]) => {
    const hash = digest(list);
    let outcome = prior.get(hash);
    if (!outcome) {
      const result = await scrub(input, { config, semantic: async () => list });
      if (styles(input) !== styles(result.output)) throw Error("Style altered");
      outcome = desktopOutcome(row, result);
      prior.set(hash, outcome);
    }
    results.get(name)!.push(outcome);
  };
  await record("native", raw);
  await record("line", line);
  for (const [key, policy] of plans) await record(key, supportedReading(base, possible, policy));
  if ((i + 1) % 1024 === 0) console.error(suite, i + 1, cached.size);
}
const pass = (model: string) => {
  const records = results.get(model)!;
  return { model, records, suite, corpus, outputs: digest(records.map((r) => r.output)) };
};
const baseline = pass("native");
const summary = [];
for (const [name, records] of results) {
  const candidate = pass(name);
  if (name === "native" || name === "line" || name === choice)
    writeFileSync(prefix + "-" + name + ".json", JSON.stringify(candidate), { flag: "wx" });
  const audit = desktopReport(rows, baseline, candidate);
  const newInvalid = records.filter(
    (r, i) =>
      (r.nested || r.violations) &&
      !baseline.records[i]!.violations &&
      !baseline.records[i]!.nested,
  ).length;
  summary.push({ suite, model: name, newInvalid, ...audit.candidate, ...audit.delta });
}
csv(summary);
