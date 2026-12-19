import { expect, it } from "vite-plus/test";
import {
  reviewMixtures,
  reviewReport,
  reviewScores,
  reviewSelection,
} from "../scripts/studies/review-budget.ts";

it("ranks empty decisions explicitly and separates added coverage from other variation", () => {
  const probes = Array<string>(32).fill("1000");
  probes[0] = "0000";
  probes[31] = "1100";
  probes[10] = "0010";
  const scores = reviewScores("1011", "1000", [], probes);
  expect(scores).toMatchObject({
    one: 1,
    four: 2,
    all: 3,
    added: 2,
    stages: 0.5,
    noHit: 1,
    emptyMask: 0,
  });
  const hit = reviewScores("1011", "1000", [0.9, 0.3], probes);
  expect(hit.confidenceEmptyFirst).toBe(-0.3);
  expect(scores.confidenceEmptyFirst).toBeGreaterThan(hit.confidenceEmptyFirst);
  expect(scores.confidenceEmptyLast).toBeLessThan(hit.confidenceEmptyLast);
  expect(() => reviewScores("10", "10", [], probes)).toThrow("masks");
});
it("splits remaining places uniformly across a boundary tie", () => {
  expect(reviewSelection([0, 2, 2, 3, 2], 2)).toEqual({
    cutoff: 2,
    tied: 3,
    places: 1,
    weights: [0, 1 / 3, 1 / 3, 1, 1 / 3],
  });
  expect(() => reviewSelection([0, NaN], 1)).toThrow();
  expect(() => reviewSelection([1], 2)).toThrow();
});
it("counts whole misses without a prediction and recomputes ranks after removing each layout", () => {
  const rows = Array.from({ length: 1536 }, (_, index) => {
    const empty = index < 96;
    const output = empty ? "00" : "10";
    return {
      scores: reviewScores(output, output, empty ? [] : [0.5], Array<string>(32).fill(output)),
      targetMask: output,
      layout: String(Math.floor(index / 96)),
      technical: index >= 768,
    };
  });
  const report = reviewReport(rows);
  const result = report.all.find((r) => r.policy === "noHit" && r.budget === 154)!;
  expect(result.counts).toEqual({ whole: 96, exposed: 768, damaged: 768, either: 1536, noHit: 96 });
  expect(result.selected.whole).toBe(96);
  expect(result.unreviewedWhole).toBe(0);
  expect(report.omitted["0"]![0]!.counts.whole).toBe(0);
  expect(report.omitted["1"]![0]!.selected.whole).toBeCloseTo(9.6);
});

it("changes the competition for review without changing the pool of whole misses", () => {
  const scores = reviewScores("0", "0", [], Array<string>(32).fill("0"));
  const rows = Array.from({ length: 1536 }, (_, i) => ({
    scores,
    layout: "sample",
    targetMask: "0",
    technical: i >= 1152,
  }));
  const uniform = reviewMixtures(rows).filter((r) => r.policy === "uniform");
  expect(uniform.map((r) => r.budget)).toEqual([231, 462, 1155]);
  for (const result of uniform) {
    expect(result.counts.whole).toBe(1152);
    expect(result.selected.whole).toBeCloseTo(115.5);
  }
  expect(() => reviewMixtures(rows.slice(1))).toThrow("balance");
});
