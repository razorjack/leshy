/// <reference types="node" />
import { backends, type Backend } from "../benchmark/v1/models.ts";
import { load } from "../benchmark/v1/inference.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { contextTargets, suffixes, type ContextTarget } from "./matched-context.ts";
import { ranking, type Decision } from "./matched-metrics.ts";
import { calibratedFloor, matchedStudy, resolvedMask } from "./matched-study.ts";
import { verifyLengths } from "./matched-tokens.ts";

const changes = (values: string[]) => new Set(values).size > 1;

const geometry = (entries: Prediction[]) =>
  JSON.stringify(entries.map(({ start, end, detector, type }) => [start, end, detector, type]));

const transplant = (entries: Prediction[], limit: number, source: Prediction[]) => {
  let index = 0;
  return entries.map((entry) =>
    entry.end > limit ? entry : { ...entry, score: source[index++]!.score },
  );
};

const counts = () => ({
  both: 0,
  modelOnly: 0,
  pipelineOnly: 0,
  neither: 0,
  noCrossing: 0,
  shape: 0,
  scoreSufficient: 0,
  scoreReplicates: 0,
  scoreNecessary: 0,
});

// Compare only prefix predictions with identical geometry in the same order.
// Keep the original suffix when varying scores and vice versa.
export const scoreIntervention = async (
  target: ContextTarget,
  rows: Decision[],
  entries: Prediction[][],
  resolve = resolvedMask,
) => {
  if (rows.length !== entries.length || rows.length !== suffixes.length)
    throw Error("Missing suffix");
  const result = counts();
  const model = changes(rows.map((row) => row.model));
  const natural = rows.map((row) => row.pipeline);
  const pipeline = changes(natural);
  if (model) result[pipeline ? "both" : "modelOnly"]++;
  else result[pipeline ? "pipelineOnly" : "neither"]++;
  if (!result.pipelineOnly) return result;
  const limit = target.input.length;
  if (entries.some((list) => list.some((span) => span.start < limit && span.end > limit)))
    return result;
  result.noCrossing++;
  const prefix = entries.map((list) => list.filter((span) => span.end <= limit));
  if (changes(prefix.map(geometry))) return result;
  result.shape++;
  const varied = [],
    fixed = [];
  for (const [index, list] of entries.entries()) {
    const scores = transplant(entries[0]!, limit, prefix[index]!);
    const frozen = transplant(list, limit, prefix[0]!);
    varied.push(await resolve(target, target.input + suffixes[0]!, scores));
    fixed.push(await resolve(target, target.input + suffixes[index]!, frozen));
  }
  if (changes(varied)) result.scoreSufficient++;
  if (varied.every((value, index) => value === natural[index])) result.scoreReplicates++;
  if (!changes(fixed)) result.scoreNecessary++;
  return result;
};

type Point = Parameters<typeof ranking>[0][number];
const anchors = () => suffixes.map(() => ({ model: [] as Point[], pipeline: [] as Point[] }));

const addRanks = (groups: ReturnType<typeof anchors>, target: ContextTarget, rows: Decision[]) => {
  const expected = (target.role === "technical" ? "0" : "1").repeat(target.end - target.start);
  for (const [i, row] of rows.entries()) {
    if (row.confidence === undefined) continue;
    for (const key of ["model", "pipeline"] as const) {
      const same = rows.filter((other) => other[key] === row[key]).length - 1;
      groups[i]![key].push({
        error: row[key] !== expected,
        score: row.confidence,
        agreement: same / (rows.length - 1),
      });
    }
  }
};

export const matchedDiagnostics = () => {
  const groups = new Map<
    string,
    { totals: ReturnType<typeof counts>; ranks: ReturnType<typeof anchors> }
  >();
  const observe = async (target: ContextTarget, rows: Decision[], entries: Prediction[][]) => {
    const changes = await scoreIntervention(target, rows, entries);
    const keys = ["all", "role/" + target.role];
    if (target.role !== "technical") keys.push("identities");
    for (const key of keys) {
      const group = groups.get(key) ?? { totals: counts(), ranks: anchors() };
      for (const name of Object.keys(changes) as (keyof typeof changes)[])
        group.totals[name] += changes[name];
      addRanks(group.ranks, target, rows);
      groups.set(key, group);
    }
  };
  const summary = () =>
    Object.fromEntries(
      Array.from(groups, ([key, { totals, ranks }]) => [
        key,
        {
          totals,
          anchors: ranks.map(({ model, pipeline }) => ({
            model: ranking(model),
            pipeline: ranking(pipeline),
          })),
        },
      ]),
    );
  return { observe, summary };
};

if (import.meta.main) {
  const model = process.argv[2] as Backend;
  if (!Object.hasOwn(backends, model)) throw Error("Expected a benchmark model");
  const tokens = verifyLengths(model);
  const infer = await load(model);
  const diagnostics = matchedDiagnostics();
  const study = await matchedStudy(
    contextTargets(),
    calibratedFloor(model),
    (input) => predict(input, infer),
    diagnostics.observe,
  );
  console.log(
    JSON.stringify({ model, ...tokens, ...study, diagnostics: diagnostics.summary() }, null, 2),
  );
}
