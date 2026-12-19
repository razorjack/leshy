import { expect, it } from "vite-plus/test";
import { contextTargets, suffixes } from "../scripts/studies/matched-context.ts";
import { compareMasks, cutoffStudy } from "../scripts/studies/runtime-cutoffs.ts";

it("counts lost and gained coverage independently of the change in mask length", () => {
  expect(compareMasks("110", "011", false)).toMatchObject({
    exposed: 1,
    covered: 1,
    addedTechnical: 0,
  });
  expect(compareMasks("110", "011", true)).toMatchObject({
    exposed: 0,
    addedTechnical: 1,
    restoredTechnical: 1,
  });
  expect(() => compareMasks("11", "1", true)).toThrow("width");
});

it("checks a score swap both ways and counts newly affected conditions away from the cutoff", async () => {
  const target = contextTargets().find(
    (row) => row.role === "technical" && row.layout === "nested",
  )!;
  const { start, end } = target;
  const infer = (score: number) => async (_input: string, index: number) => [
    {
      start,
      end,
      type: "org" as const,
      detector: "org",
      score: index === 1 ? score + 0.05 : score,
    },
  ];
  const result = await cutoffStudy([target], infer(0.499), infer(0.501));
  expect(result.swaps).toHaveLength(suffixes.length - 1);
  expect(result.swaps[0]?.trials).toMatchObject([
    {
      detector: "org",
      overlap: true,
      forward: true,
      reverse: true,
      straddles: true,
      nativeBoundary: true,
      wasmBoundary: true,
    },
  ]);
  expect(result.groups["0.5/all"]).toMatchObject({
    conditions: suffixes.length,
    disagreements: 31,
    removed: 0,
    introduced: 0,
  });
  expect(result.groups["0.55/all"]).toMatchObject({
    disagreements: 1,
    removed: 31,
    introduced: 1,
    native: { restoredTechnical: 1 },
    wasm: { restoredTechnical: 31 },
  });
  expect(result.groups["0.4/all"]?.native.addedTechnical).toBe(31);
});

it("skips score attribution when prediction geometry differs", async () => {
  const target = contextTargets().find(
    (row) => row.role === "technical" && row.layout === "nested",
  )!;
  const { start, end } = target;
  const result = await cutoffStudy(
    [target],
    async () => [],
    async () => [{ start, end, type: "org", detector: "org", score: 0.8 }],
  );
  expect(result.groups["0.5/all"]?.disagreements).toBe(suffixes.length);
  expect(result.swaps).toEqual([]);
});
