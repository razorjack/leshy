import { execFileSync } from "node:child_process";
import { expect, it } from "vite-plus/test";
import {
  busyPercent,
  distribution,
  editGroups,
  paired,
  rendererPeak,
} from "../scripts/edition2/timing.ts";

it("reports nearest ranks without sorting away request order", () => {
  const values = Array.from({ length: 100 }, (_, i) => 100 - i);
  expect(distribution(values)).toEqual({ n: 100, median: 50, p95: 95, p99: 99 });
  expect(values[0]).toBe(100);
  expect(() => distribution([])).toThrow();
  expect(() => distribution([1, NaN])).toThrow();
});

it("separates initial loads, revisions and undo without pooling passes", () => {
  const groups = editGroups(Array.from({ length: 576 }, (_, i) => i % 6));
  expect(groups[0]!.values).toHaveLength(480);
  expect(groups[0]!.values).not.toContain(0);
  expect(groups.slice(1).map((g) => g.name)).toEqual([
    "original",
    "word",
    "width",
    "one",
    "nine",
    "undo",
  ]);
  for (const [index, group] of groups.slice(1).entries())
    expect(group.values).toEqual(Array(96).fill(index));
  expect(() => editGroups(Array(575).fill(0))).toThrow();
});

it("requires a successful recorder covering the measurement interval", () => {
  const record = {
    header: {},
    sha256: "",
    exit: 0,
    samples: 3,
    first: 0,
    last: 20,
    bracket: [4, 20] as [number, number],
    ticks: [20, 80] as [number, number],
    peakLoad1: 1,
    minFree: 1,
  };
  expect(busyPercent(record, 5, 19)).toBe(75);
  expect(() => busyPercent(record, 3, 19)).toThrow();
  expect(() => busyPercent({ ...record, exit: 1 }, 5, 19)).toThrow();
  expect(() => busyPercent({ ...record, ticks: [0, 0] }, 5, 19)).toThrow();
});

it("never substitutes zero or a sum for a missing or ambiguous peak", () => {
  expect(rendererPeak([])).toBe("");
  expect(rendererPeak([10, 11])).toBe("");
  expect(rendererPeak([10])).toBe(10);
});

it("pairs requests before computing the signed median difference", () => {
  expect(paired([4, 8, 1, 7], [7, 4, 8, 7])).toEqual({
    glinerFaster: 2,
    nymFaster: 1,
    ties: 1,
    medianDelta: -3,
  });
  expect(() => paired([1], [])).toThrow();
});

it("rebuilds the Ryzen tables without a worker, inference or model files", () => {
  const result = execFileSync(process.execPath, ["scripts/edition2/timing-export.ts"], {
    encoding: "utf8",
  });
  expect(result).toContain("Verified 48 jobs and 11424 timed requests");
});
