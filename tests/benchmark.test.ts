import { describe, expect, it } from "vite-plus/test";
import { corpus, type Example } from "../scripts/benchmark/corpus.ts";
import { record, report } from "../scripts/benchmark/score.ts";
import { debugCorpus } from "../scripts/benchmark/v1/debug.ts";
import { viterbi, privacySpans, byteOffsets } from "../scripts/benchmark/v1/privacy.ts";
import { joinParts } from "../scripts/benchmark/v1/inference.ts";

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

describe("edition one", () => {
  it("uses new documents and scores every marked occurrence", () => {
    const seen = new Set([...corpus("calibration"), ...corpus("test")].map((row) => row.input));
    const fresh = debugCorpus();
    expect(fresh).toHaveLength(600);
    expect(fresh.filter((row) => !row.gold.length)).toHaveLength(180);
    expect(fresh.flatMap((row) => row.gold)).toHaveLength(810);
    for (const example of fresh) {
      expect(seen.has(example.input)).toBe(false);
      seen.add(example.input);
      const score = record(report(), example, example.gold);
      expect(score.full).toBe(example.gold.length);
      expect(score.excess).toBe(0);
    }
  });
  it("keeps BIOES paths valid even when an inside tag scores highest at a boundary", () => {
    const labels = [
      "O",
      "B-private_person",
      "I-private_person",
      "E-private_person",
      "S-private_person",
    ];
    const logits = Float32Array.from([0, 8, 10, 0, 1, 0, 1, 9, 8, 0]);
    expect(viterbi(labels, logits)).toEqual([1, 3]);
    expect(privacySpans(" Jan Kowalski", ["ĠJan", "ĠKowalski"], labels, logits)).toMatchObject([
      { start: 1, end: 13, text: "Jan Kowalski", type: "person" },
    ]);
    expect(byteOffsets("Ł🚲!", ["ab", "c", "def", "!"])).toEqual([0, 1, 1, 3, 4]);
    expect(() => byteOffsets("Ł", ["a"])).toThrow(/alignment/);
  });
  it("joins adjacent name parts without swallowing punctuation", () => {
    const input = "Jan Fox, Lee";
    const spans = [
      [0, 3],
      [4, 7],
      [9, 12],
    ].map(([start, end]) => ({
      start: start!,
      end: end!,
      text: input.slice(start, end),
      source: "semantic" as const,
      score: 1,
      detector: "person",
      type: "person" as const,
    }));
    expect(joinParts(input, spans).map((span) => span.text)).toEqual(["Jan Fox", "Lee"]);
  });
});
