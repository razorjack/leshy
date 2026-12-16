import { describe, expect, it } from "vite-plus/test";
import { corpus, type Example } from "../scripts/benchmark/corpus.ts";
import { record, report } from "../scripts/benchmark/score.ts";

describe("scrub benchmark", () => {
  it("uses disjoint documents with ordered annotations", () => {
    const calibration = new Set(corpus("calibration").map((example) => example.input));
    const examples = corpus("test");
    expect(examples).toHaveLength(1920);
    for (const { input, gold } of examples) {
      expect(calibration.has(input)).toBe(false);
      let cursor = 0;
      for (const { start, end } of gold) {
        expect(start).toBeGreaterThanOrEqual(cursor);
        expect(input.slice(start, end)).not.toBe("");
        expect(end).toBeLessThanOrEqual(input.length);
        cursor = end;
      }
    }
  });

  it("counts partial and missed repeats separately from exact and oversized matches", () => {
    const example: Example = {
      id: "test",
      locale: "en",
      format: "chat",
      input: "Jan Jan Jan Jan",
      gold: [0, 4, 8, 12].map((start) => ({ start, end: start + 3, type: "person" })),
    };
    const summary = report();
    const counts = record(summary, example, [
      example.gold[0]!,
      { start: 4, end: 6, type: "person" },
      { start: 11, end: 15, type: "org" },
    ]);
    expect(counts).toMatchObject({
      full: 2,
      partial: 1,
      missed: 1,
      exact: 1,
      exposed: 4,
      excess: 1,
      leaking: 1,
    });
    expect(summary.entity.person?.full).toBe(2);
    expect(record(summary, { ...example, gold: [] }, example.gold).falseAlarms).toBe(1);
  });
});
