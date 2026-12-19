import { expect, it } from "vite-plus/test";
import { contextTargets, suffixes } from "../scripts/studies/matched-context.ts";
import { matchedDiagnostics, scoreIntervention } from "../scripts/studies/matched-diagnostics.ts";
import type { Prediction } from "../scripts/climb/evaluate.ts";

const target = contextTargets()[0]!;
const hit = "1".repeat(target.end - target.start);
const miss = "0".repeat(hit.length);
const rows = suffixes.map((_, i) => ({
  model: hit,
  pipeline: i % 2 ? hit : miss,
  fixed: miss,
  confidence: i % 2 ? 0.9 : 0.4,
}));
const entries = rows.map(({ confidence }) => [
  {
    start: target.start,
    end: target.end,
    score: confidence,
    detector: "person",
    type: "person" as const,
  },
  {
    start: target.input.length + 1,
    end: target.input.length + 5,
    score: 1 - confidence,
    detector: "org",
    type: "org" as const,
  },
]);

it("isolates prefix scores while preserving the original suffix predictions", async () => {
  const applied: number[][] = [];
  const measure = async (_: typeof target, _input: string, spans: Prediction[]) => {
    applied.push(spans.map((span) => span.score));
    return spans[0]!.score > 0.5 ? hit : miss;
  };
  const original = structuredClone(entries);
  const result = await scoreIntervention(target, rows, entries, measure);
  expect(result).toMatchObject({
    pipelineOnly: 1,
    shape: 1,
    scoreReplicates: 1,
    scoreNecessary: 1,
    scoreSufficient: 1,
  });
  expect(applied[2]).toEqual([0.9, 0.6]);
  expect(applied[3]).toEqual([0.4, 1 - 0.9]);
  expect(entries).toEqual(original);
});

it("avoids attributing a prediction that crosses the cut or changes type", async () => {
  const crossed = structuredClone(entries);
  crossed[1]![0]!.end = target.input.length + 1;
  expect((await scoreIntervention(target, rows, crossed)).noCrossing).toBe(0);
  const changed = structuredClone(entries);
  changed[2]![0]!.detector = "org";
  expect(await scoreIntervention(target, rows, changed)).toMatchObject({ noCrossing: 1, shape: 0 });
});

it("changes the anchor without counting the repeated baseline or ranking missing hits", async () => {
  const metrics = matchedDiagnostics();
  const decisions = rows.map((row, i) => ({
    ...row,
    model: row.pipeline,
    confidence: i ? row.confidence : undefined,
  }));
  await metrics.observe(target, decisions, entries);
  const all = metrics.summary().all!;
  expect(all.anchors).toHaveLength(32);
  expect(all.anchors[0]!.model.hits).toBe(0);
  expect(all.anchors[1]!.model).toMatchObject({ hits: 1, errors: 0, agreementAUC: null });
  expect(all.anchors[2]!.pipeline.errors).toBe(1);
  expect(all.totals.both).toBe(1);
});
