/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { stages, stageReport } from "./paired-stages.ts";
import { comparePanel } from "./transfer-report.ts";
import { additionEffect, exactPrediction, relation } from "./addition-score.ts";
import { evidence } from "./transfer-trace.ts";

const load = (rows: Case[], model: "gliner" | "nym", raw: string, file: string) => {
  const worker = readDesktopPass(raw),
    capture = readDesktopPass(file);
  const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (
    worker.model !== (model === "gliner" ? "gliner" : "nym-cache") ||
    capture.model !== model + "-trace" ||
    desktopReport(rows, worker, capture).delta.validPairs !== rows.length ||
    digest(worker.records) !== digest(capture.records) ||
    trace.length !== rows.length ||
    digest(trace) !== traceDigest
  )
    throw Error("Worker parity or trace failure");
  const { config, select } =
    model === "nym"
      ? desktopNym(userConfig)
      : {
          config: resolveConfig(userConfig),
          select: (_input: string, entries: Span[]) => entries,
        };
  const inputs = rows.map(({ input }, i) => {
    const adapter = restore(input, trace[i]!);
    return { adapter, selected: select(input, adapter) };
  });
  return { model, worker, inputs, config, traceDigest };
};
type Stream = ReturnType<typeof load>;

const run = async (row: Case, stream: Stream, spans: Span[]) => {
  const result = await scrub(row.input, { config: stream.config, semantic: async () => spans });
  const record = desktopOutcome(row, result);
  if (record.violations || record.nested) throw Error("Invalid output " + row.id);
  return {
    result,
    record,
    output: record.output,
    spans: result.replacements,
    unsafe: Boolean(record.unsafeDocuments),
  };
};
const replay = async (row: Case, i: number, stream: Stream) => {
  const { adapter, selected } = stream.inputs[i]!;
  const before = await run(row, stream, selected);
  if (digest(before.record) !== digest(stream.worker.records[i])) throw Error("Mismatch " + row.id);
  return stages(row, adapter, selected, before.result);
};

const enumerate = (rows: Case[], stream: Stream) =>
  rows.flatMap((row, i) => {
    if (row.format !== "block" && !(row.format === "plain" && row.id.split("/")[2] === "alone"))
      return [];
    const { selected } = stream.inputs[i]!;
    return row.gold.map((mark, index) => ({
      i,
      index,
      kind: relation(mark, selected),
      strict: evidence(row.input, mark, selected) !== "covered",
      proposals: digest(selected),
      incident: row.id.split("/")[1]!,
    }));
  });
const interventions = async (rows: Case[], stream: Stream, plan: ReturnType<typeof enumerate>) => {
  const outcomes = [];
  for (const entry of plan) {
    const { i, index, kind } = entry;
    if (kind === "exact") continue;
    const row = rows[i]!,
      { selected } = stream.inputs[i]!;
    if (digest(selected) !== entry.proposals) throw Error("Proposal order changed");
    const added = restore(row.input, [exactPrediction(row.gold[index]!)!])[0]!;
    const before = await run(row, stream, selected);
    if (digest(before.record) !== digest(stream.worker.records[i]))
      throw Error("Baseline mismatch");
    const changed = [...selected, added];
    const after = await run(row, stream, changed);
    const effect = additionEffect(row, index, before, after);
    const ranges = before.spans.map((s) => ({ start: s.sourceStart, end: s.sourceEnd }));
    const atRisk = row.gold.some(
      (m, j) => j !== index && evidence(row.input, m, ranges) !== "whole",
    );
    const baseline = await run(row, stream, []);
    const only = await run(row, stream, [added]);
    const alone = additionEffect(row, index, baseline, only);
    changed.pop();
    if (
      digest(changed) !== entry.proposals ||
      digest((await run(row, stream, changed)).record) !== digest(before.record)
    )
      throw Error("Undo failed");
    if (
      effect.lost &&
      digest((await run(row, stream, [...selected, added])).record) !== digest(after.record)
    )
      throw Error("Loss did not reproduce");
    const union = (entries: Span[]) =>
      entries.map((s) => ({ sourceStart: s.start, sourceEnd: s.end }));
    const control = additionEffect(
      row,
      index,
      { ...before, spans: union(selected) },
      { ...after, spans: union([...selected, added]) },
    );
    if (control.lost || control.damaged) throw Error("Union violated monotonicity");
    outcomes.push({ ...entry, atRisk, ...effect, aloneOther: alone.otherLetter });
  }
  return outcomes;
};

const csv = (records: object[]) =>
  !records.length
    ? ""
    : [Object.keys(records[0]!).join(","), ...records.map((r) => Object.values(r).join(","))].join(
        "\n",
      ) + "\n";
if (import.meta.main) {
  const [suite, prefix, g, gt, n, nt] = process.argv.slice(2);
  if ((suite !== "independent" && suite !== "sealed") || !prefix || !g || !gt || !n || !nt)
    throw Error("Expected suite, output prefix and two worker/trace pairs");
  const rows = desktopCases(suite);
  const gliner = load(rows, "gliner", g, gt),
    nym = load(rows, "nym", n, nt);
  if (gliner.worker.suite !== suite || nym.worker.suite !== suite) throw Error("Wrong suite");
  const save = (file: string, data: string) =>
    writeFileSync(prefix + "-" + file, data, { flag: "wx" });
  const plans = [gliner, nym].map((stream) => ({ stream, plan: enumerate(rows, stream) }));
  for (const { stream, plan } of plans) {
    save(stream.model + "-plan.json", JSON.stringify(plan));
    console.log(
      stream.model,
      stream.worker.corpus,
      stream.traceDigest,
      stream.worker.outputs,
      digest(plan),
    );
  }
  const pairs = [];
  for (const [i, row] of rows.entries())
    pairs.push({ row, g: await replay(row, i, gliner), n: await replay(row, i, nym) });
  const summary = stageReport(pairs);
  save("stages.csv", csv(summary));
  save("desktop.csv", csv(comparePanel(rows, gliner.worker, nym.worker)));
  save("states.json", JSON.stringify(pairs.map(({ g, n }) => ({ g, n }))));
  for (const { stream, plan } of plans) {
    const results = await interventions(rows, stream, plan);
    save(stream.model + "-effects.csv", csv(results));
    console.log(stream.model, results.length, results.filter((row) => row.lost).length);
  }
}
