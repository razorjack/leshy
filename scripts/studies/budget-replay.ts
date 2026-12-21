/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { budgetCases, type BudgetPredictions } from "./budget-capture.ts";
import { caps, cutoffs, folds, partition, selectFloor } from "./budget-selection.ts";
import { desktopNym } from "./nym-config.ts";
import { stages } from "./paired-stages.ts";

type Row = ReturnType<typeof budgetCases>[number];
export type Track = "original" | "aligned" | "nym";
const formats = ["all", "plain", "block", "target"];
const gliner = resolveConfig(userConfig);
const nym = desktopNym(userConfig);
export const resolveBudget = async (
  row: { input: string },
  track: Track,
  entries: Prediction[],
) => {
  const proposals = restore(row.input, entries);
  const selected = track === "nym" ? nym.select(row.input, proposals) : proposals;
  const result = await scrub(row.input, {
    config: track === "nym" ? nym.config : gliner,
    semantic: async () => selected,
  });
  return { proposals, selected, result };
};
export const run = async (row: Case, track: Track, entries: Prediction[]) => {
  const { proposals, selected, result } = await resolveBudget(row, track, entries);
  const marks = stages(row, proposals, selected, result).map((s) => s.final);
  const alarm = !marks.length && row.input !== result.output;
  return { marks, alarm, hash: digest(result) };
};
type Trial = Awaited<ReturnType<typeof run>>;
export const compare = (reference: Trial, trial: Trial) => {
  const { marks, alarm } = trial;
  return {
    controls: Number(!marks.length),
    alarms: Number(alarm),
    newAlarms: Number(alarm && !reference.alarm),
    cleared: Number(!alarm && reference.alarm),
    covered: marks.filter((s) => s === "covered").length,
    partial: marks.filter((s) => s === "partial").length,
    whole: marks.filter((s) => s === "whole").length,
    newWhole: marks.filter((s, i) => s === "whole" && reference.marks[i] !== "whole").length,
    recovered: marks.filter((s, i) => s !== "whole" && reference.marks[i] === "whole").length,
    changed: Number(reference.hash !== trial.hash),
  };
};

const evaluate = async (row: Row, track: Track, entries: Prediction[]) => {
  const reference = await run(row, track, entries);
  // A fixed proposal list produces the same policy input between adjacent scores.
  const cache = new Map([[entries.length, reference]]);
  const scores = [];
  for (const floor of cutoffs) {
    const keep = entries.filter((s) => s.score >= floor);
    const trial = cache.get(keep.length) ?? (await run(row, track, keep));
    cache.set(keep.length, trial);
    scores.push(compare(reference, trial));
  }
  return { row, scores };
};

type RecordSet = Awaited<ReturnType<typeof evaluate>>[];
const sum = (records: RecordSet, index: number) => {
  const totals = { ...records[0]!.scores[index]! };
  const fields = Object.keys(totals) as (keyof typeof totals)[];
  for (const record of records.slice(1)) {
    const values = record.scores[index]!;
    for (const field of fields) totals[field] += values[field];
  }
  return totals;
};

const byFormat = (records: RecordSet, index: number) =>
  formats.map((format) => ({
    format,
    ...sum(
      records.filter((r) => format === "all" || r.row.format === format),
      index,
    ),
  }));

const analyze = (track: Track, records: RecordSet) => {
  const curve = cutoffs.flatMap((floor, index) =>
    byFormat(records, index).map((r) => ({ track, floor, ...r })),
  );
  const choices = [];
  const held = [];
  for (const cap of caps) {
    const tested: RecordSet = [];
    for (const fold of folds) {
      const train = records.filter((r) => partition(r.row, fold) === "train");
      const test = records.filter((r) => partition(r.row, fold) === "test");
      assert.equal(train.length, 648);
      assert.equal(test.length, 72);
      const trials = cutoffs.map((floor, index) => ({ floor, index, ...sum(train, index) }));
      const choice = selectFloor(trials, cap);
      if (!choice)
        throw Error("Infeasible cap " + cap + " in " + track + " " + JSON.stringify(fold));
      const counts = sum(test, choice.index);
      choices.push({
        track,
        cap,
        ...fold,
        floor: choice.floor,
        trainAlarms: choice.alarms,
        trainWhole: choice.whole,
        trainPartial: choice.partial,
        ...counts,
      });
      for (const { row, scores } of test) tested.push({ row, scores: [scores[choice.index]!] });
    }
    assert.equal(tested.length, records.length);
    assert.equal(new Set(tested.map((r) => r.row.id)).size, records.length);
    for (const entry of byFormat(tested, 0)) held.push({ track, cap, ...entry });
  }
  return { curve, choices, held };
};

export const save = (dir: string, file: string, rows: object[]) => {
  const lines = [
    Object.keys(rows[0]!).join(","),
    ...rows.map((row) => Object.values(row).join(",")),
  ];
  writeFileSync(dir + "/" + file + ".csv", lines.join("\n") + "\n", { flag: "wx" });
};

export const loadBudget = (file: string) => {
  const batch = JSON.parse(readFileSync(file, "utf8")) as {
    data: BudgetPredictions[];
    hash: string;
    corpus: string;
  };
  const rows = budgetCases();
  assert.equal(digest(rows), batch.corpus);
  assert.equal(digest(batch.data), batch.hash);
  assert.equal(batch.data.length, rows.length);
  return { rows, data: batch.data };
};
if (import.meta.main) {
  const [file, dir] = process.argv.slice(2);
  assert(file && dir);
  const { rows, data } = loadBudget(file);
  const reports = [];
  for (const track of ["original", "aligned", "nym"] as const) {
    const records: RecordSet = [];
    for (const [i, row] of rows.entries()) {
      records.push(await evaluate(row, track, data[i]![track]));
    }
    reports.push(analyze(track, records));
  }
  for (const key of ["curve", "choices", "held"] as const)
    save(
      dir,
      key,
      reports.flatMap<object>((report) => report[key]),
    );
}

export const fittedPolicy = (dir: string) => {
  const fitted = readFileSync(dir + "/sensitivity.csv", "utf8")
    .trim()
    .split("\n")
    .map((line) => line.split(","));
  const settings = (track: Track, policy: string) => {
    if (policy === "default") return { person: 0, org: 0, address: 0 };
    const match = fitted.filter((r) => r[0] === track && r[1] === policy && r[2] === "full");
    assert.equal(match.length, 1);
    const [, , , person, org, address] = match[0]!;
    return { person: Number(person), org: Number(org), address: Number(address) };
  };
  return (entries: Prediction[], track: Track, policy: string) => {
    const floor = settings(track, policy);
    return entries.filter((s) => {
      assert(s.detector === "person" || s.detector === "org" || s.detector === "address");
      return s.score >= floor[s.detector];
    });
  };
};
