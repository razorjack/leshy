import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { folds, partition, selectFloor } from "../scripts/studies/budget-selection.ts";

const csv = (name: string) => {
  const [header, ...lines] = readFileSync("docs/research/" + name + ".csv", "utf8")
    .trim()
    .split("\n");
  const fields = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (values.length !== fields.length) throw Error("Invalid row");
    return Object.fromEntries(fields.map((k, i) => [k, values[i]!]));
  });
};

it("holds out every layout and identity combination once without sharing either factor", () => {
  for (let layout = 0; layout < 12; layout++) {
    for (let group = 0; group < 16; group++) {
      const assignments = folds.map((f) => partition({ layout, group }, f));
      expect(assignments.filter((v) => v === "test")).toHaveLength(1);
      expect(assignments.filter((v) => v === "train")).toHaveLength(9);
      expect(assignments.filter((v) => v === "omit")).toHaveLength(6);
    }
  }
});

it("respects the cap before optimizing whole, partial, alarms and floor", () => {
  const base = { controls: 100, alarms: 10, whole: 2, partial: 3, floor: 0.5 };
  const trials = [
    { ...base, alarms: 11, whole: 0 },
    { ...base, whole: 3, partial: 0 },
    { ...base, alarms: 6, partial: 4 },
    { ...base, floor: 0.9 },
    base,
  ];
  expect(selectFloor(trials, 10)).toEqual(base);
  expect(selectFloor(trials, 5)).toBeUndefined();
  expect(selectFloor([...trials, { ...base, alarms: 9 }], 10)?.alarms).toBe(9);
});

it("reconciles all omitted test cells with the original curves and the separate grid search", () => {
  const held = csv("budgets/held");
  const choices = csv("budgets/choices");
  const sweep = csv("budgets/curve");
  const grid = csv("budgets/sensitivity");
  expect(choices).toHaveLength(240);
  expect(sweep).toHaveLength(300);
  expect(grid).toHaveLength(102);
  for (const row of held) {
    const baseline = sweep.find(
      (r) => r.track === row.track && r.format === row.format && r.floor === "0",
    )!;
    expect(+row.whole! - +baseline.whole!).toBe(+row.newWhole! - +row.recovered!);
    expect(+row.alarms! - +baseline.alarms!).toBe(+row.newAlarms! - +row.cleared!);
    if (row.format !== "all") continue;
    const picked = choices.filter((r) => r.track === row.track && r.cap === row.cap);
    expect(picked).toHaveLength(16);
    for (const key of ["alarms", "whole", "partial", "newWhole", "recovered", "controls"])
      expect(picked.reduce((sum, r) => sum + Number(r[key]), 0)).toBe(Number(row[key]));
    for (const r of picked) {
      expect(+r.trainAlarms! * 100).toBeLessThanOrEqual(324 * Number(row.cap));
      if (row.cap !== "10") continue;
      const match = grid.find(
        (x) =>
          x.track === r.track &&
          x.policy === "shared" &&
          Number(x.fold) === 4 * Number(r.layout) + Number(r.group),
      )!;
      expect(match.person).toBe(r.floor);
      expect([match.alarms, match.whole, match.partial]).toEqual([r.alarms, r.whole, r.partial]);
    }
  }
});

for (const panel of ["independent", "sealed"]) {
  it("reconciles " + panel + " transfer with the archived default arms and paired outcomes", () => {
    const table = csv("budgets/" + panel);
    expect(table).toHaveLength(36);
    const archive = csv("coordinates/" + panel + "-arms");
    for (const r of table) {
      const nym = table.find(
        (x) => x.format === r.format && x.policy === r.policy && x.track === "nym",
      )!;
      const total = (...keys: string[]) => keys.reduce((n, k) => n + Number(r[k]), 0);
      expect(total("CC", "CP", "CW")).toBe(Number(r.covered));
      expect(total("PC", "PP", "PW")).toBe(Number(r.partial));
      expect(total("WC", "WP", "WW")).toBe(Number(r.whole));
      expect(total("CW", "PW", "WW")).toBe(Number(nym.whole));
      if (r.format === "all" || r.policy !== "default") continue;
      const previous = archive.find((x) => x.format === r.format && x.arm === r.track)!;
      for (const field of ["whole", "partial", "covered", "alarms"])
        expect(r[field]).toBe(previous[field]);
    }
  });
}

it("reconciles all public benchmark policies with the correct reference and Nym", () => {
  const rows = csv("budgets/application");
  expect(rows).toHaveLength(35);
  for (const r of rows) {
    const model = r.track === "nym" ? "nym" : "original";
    const baseline = rows.find(
      (b) => b.track === model && b.policy === "default" && b.view === r.view,
    )!;
    const nym = rows.find((n) => n.track === "nym" && n.view === r.view)!;
    const sum = (...keys: string[]) => keys.reduce((n, k) => n + Number(r[k]), 0);
    expect(sum("full", "partial", "whole")).toBe(139);
    expect(sum("personWhole", "orgWhole", "addressWhole")).toBe(+r.whole!);
    expect(sum("whole", "recovered")).toBe(+baseline.whole! + +r.newWhole!);
    for (const [code, field] of [
      ["C", "full"],
      ["P", "partial"],
      ["W", "whole"],
    ] as const) {
      expect(sum(code + "C", code + "P", code + "W")).toBe(+r[field]!);
      expect(sum("C" + code, "P" + code, "W" + code)).toBe(+nym[field]!);
    }
  }
});
