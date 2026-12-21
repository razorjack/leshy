/// <reference types="node" />
import assert from "node:assert/strict";
import { run, loadBudget, save, type Track } from "./budget-replay.ts";
import { cutoffs, folds, partition, selectFloor } from "./budget-selection.ts";
import type { Prediction } from "../climb/evaluate.ts";

const [file, dir] = process.argv.slice(2);
assert(file && dir);
const { rows, data } = loadBudget(file);
const grid = cutoffs.flatMap((person) =>
  cutoffs.flatMap((org) => cutoffs.map((address) => ({ person, org, address }))),
);
const shared = grid.filter((t) => t.person === t.org && t.person === t.address);
const blank = () => ({ whole: 0, partial: 0, alarms: 0, controls: 0 });
type Counts = ReturnType<typeof blank>;
const add = (a: Counts, b: Counts) => {
  a.whole += b.whole;
  a.partial += b.partial;
  a.alarms += b.alarms;
  a.controls += b.controls;
};

const score = async (i: number, track: Track, entries: Prediction[]) => {
  const trial = await run(rows[i]!, track, entries);
  return {
    whole: trial.marks.filter((m) => m === "whole").length,
    partial: trial.marks.filter((m) => m === "partial").length,
    controls: Number(!trial.marks.length),
    alarms: Number(trial.alarm),
  };
};

const policyCounts = async (track: Track) => {
  const cells = folds.map(() => grid.map(blank));
  for (const [i, row] of rows.entries()) {
    const entries = data[i]![track];
    const totals = cells[(row.layout % 4) * 4 + (row.group % 4)]!;
    assert(entries.length < 31);
    // Many thresholds select identical subsets. Only reuse exact subsets within this document.
    const bits = entries.map((s, j) => {
      assert(s.detector === "person" || s.detector === "org" || s.detector === "address");
      const key = s.detector;
      return grid.map((t) => (s.score >= t[key] ? 1 << j : 0));
    });
    const cache = new Map<number, Counts>();
    for (let k = 0; k < grid.length; k++) {
      let mask = 0;
      for (const field of bits) mask |= field[k]!;
      let result = cache.get(mask);
      if (!result) {
        result = await score(
          i,
          track,
          entries.filter((_, j) => mask & (1 << j)),
        );
        cache.set(mask, result);
      }
      add(totals[k]!, result);
    }
  }
  return cells;
};

const fit = async (track: Track) => {
  const cells = await policyCounts(track);
  const choices = [];
  for (const [i, fold] of [...folds, undefined].entries()) {
    const training = grid.map((t, floor) => {
      const totals = blank();
      for (const [j, test] of folds.entries()) {
        if (!fold || partition(test, fold) === "train") add(totals, cells[j]![floor]!);
      }
      assert.equal(totals.controls, fold ? 324 : 576);
      return { ...totals, floor, ...t };
    });
    for (const policy of ["shared", "labels"]) {
      const trials =
        policy === "shared" ? training.filter((t) => shared.includes(grid[t.floor]!)) : training;
      const best = selectFloor(trials, 10);
      assert(best);
      const { floor, person, org, address, whole, partial, alarms } = best;
      const outcome = fold ? cells[i]![floor]! : best;
      choices.push({
        track,
        policy,
        fold: fold ? i : "full",
        person,
        org,
        address,
        trainWhole: whole,
        trainPartial: partial,
        trainAlarms: alarms,
        controls: outcome.controls,
        alarms: outcome.alarms,
        whole: outcome.whole,
        partial: outcome.partial,
      });
    }
  }
  return choices;
};
const output = [];
for (const track of ["original", "aligned", "nym"] as const) output.push(...(await fit(track)));
save(dir, "sensitivity", output);
