import { expect, it } from "vite-plus/test";
import { matchedMetrics, ranking } from "../scripts/studies/matched-metrics.ts";
import { matchedStudy, targetMask } from "../scripts/studies/matched-study.ts";
import { contextTargets, suffixes } from "../scripts/studies/matched-context.ts";

const target = contextTargets()[0]!;
const empty = "0".repeat(target.end - target.start);
const full = "1".repeat(target.end - target.start);

it("compares only marked offsets, even for crossing, disjoint or overlapping spans", () => {
  const { start, end } = target;
  expect(
    targetMask(target, [
      { start: 0, end: start },
      { start: end, end: end + 10 },
    ]),
  ).toBe(empty);
  expect(
    targetMask(target, [
      { start: 0, end: start + 3 },
      { start: start + 2, end: end + 3 },
    ]),
  ).toBe(full);
  expect(targetMask(target, [{ start: start + 1, end: end - 1 }])).toBe(
    "0" + full.slice(1, -1) + "0",
  );
});

it("counts switches once per target and separates key, value and repeat changes", () => {
  const stats = matchedMetrics();
  const inputs = [...suffixes, suffixes[0]!];
  stats.add(
    target,
    inputs.map((suffix, index) => ({
      model: suffix.includes("Alex Park") ? full : empty,
      pipeline: index === suffixes.length ? empty : full,
      fixed: suffix.startsWith("\nname") ? full : empty,
    })),
  );
  const { model, pipeline, fixed, ranking } = stats.summary();
  expect(model).toMatchObject({
    unstable: 1,
    changedCorrectness: 1,
    fullAndNone: 1,
    repeatChanges: 0,
  });
  expect(model.axes.names).toMatchObject({ pairs: 24, changes: 12, targets: 1, opposite: 12 });
  expect(model.axes.commands).toMatchObject({ pairs: 24, changes: 0 });
  expect(model.axes.valuesAcross).toMatchObject({ pairs: 64, changes: 16 });
  expect(fixed.axes.keysAcross).toMatchObject({ pairs: 32, changes: 16 });
  expect(fixed.axes.keysPersonal).toMatchObject({ pairs: 8, changes: 8 });
  expect(fixed.axes.keysNeutral).toMatchObject({ pairs: 8, changes: 0 });
  expect(pipeline).toMatchObject({ unstable: 0, repeatChanges: 1 });
  expect(ranking.hits).toBe(0);
});

it("gives tied rankings half credit and leaves single-class groups undefined", () => {
  expect(ranking([]).scoreAUC).toBeNull();
  expect(
    ranking([
      { error: true, score: 0.3, agreement: 1 },
      { error: false, score: 0.3, agreement: 0.5 },
      { error: false, score: 0.7, agreement: 1 },
    ]),
  ).toEqual({ hits: 3, errors: 1, scoreAUC: 0.75, agreementAUC: 0.25 });
});

it("replays the initial spans against the new input without rerunning inference", async () => {
  const entries = [
    { start: target.start, end: target.end, score: 0.9, type: "person", detector: "person" },
  ];
  const result = await matchedStudy([target], 0.5, async (input) =>
    input.endsWith(suffixes[0]!) ? entries : [],
  );
  expect(result.groups.all!.model.unstable).toBe(1);
  expect(result.groups.all!.fixed.unstable).toBe(0);
  expect(result.repeatedPredictionsChanged).toBe(0);
  await expect(matchedStudy([target], 0.5, async () => null)).rejects.toThrow("Failed inference");
});
