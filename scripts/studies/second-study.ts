/// <reference types="node" />
import { digest } from "../climb/score.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";
import { projectNfc, projectionPlans } from "./projection.ts";
import { secondInput, secondPassRows, type Intervention } from "./second-pass.ts";
import { latePlans, secondReport } from "./second-score.ts";

type Pair = (input: string, second: string, index: number) => Promise<[Prediction[], Prediction[]]>;
export const secondStudy = async (mode: Intervention, pair: Pair) => {
  const rows = secondPassRows(mode);
  const report = secondReport();
  const first: string[] = [],
    second: string[] = [],
    pairs: string[] = [],
    decisions: string[] = [];
  let transformed = 0;
  for (const [index, row] of rows.entries()) {
    const text = secondInput(row.input, mode);
    if (text !== row.input) transformed++;
    const [raw, alternate] = await pair(row.input, text, index);
    restore(text, alternate);
    first.push(digest(raw));
    second.push(digest(alternate));
    pairs.push(digest([raw, alternate]));
    const projected = mode === "nfc" ? projectNfc(row.input, alternate) : alternate;
    const combined = projectionPlans(raw, projected);
    const original = await observe(row, raw);
    const transformedOnly = await observe(row, projected);
    const earlyUnion = await observe(row, combined.union);
    const earlyContaining = await observe(row, combined.containing);
    const late = latePlans(row.input, original.spans, transformedOnly.spans);
    report.record(row, original.spans, {
      transformedOnly: transformedOnly.spans,
      earlyUnion: earlyUnion.spans,
      earlyContaining: earlyContaining.spans,
      ...late,
    });
    decisions.push(
      digest([original.output, transformedOnly.output, earlyUnion.output, earlyContaining.output]),
    );
  }
  return {
    mode,
    transformed,
    corpus: digest(rows),
    raw: digest(first),
    alternate: digest(second),
    predictions: digest(pairs),
    outputs: digest(decisions),
    groups: report.groups,
  };
};

if (import.meta.main) {
  const [backend, mode, ...extra] = process.argv.slice(2);
  if (
    (backend !== "wasm" && backend !== "demo-wasm") ||
    (mode !== "nfc" && mode !== "initials") ||
    extra.length
  )
    throw Error("Expected wasm or demo-wasm and nfc or initials");
  const { infer, release } = await replayRuntime(backend);
  try {
    const result = await secondStudy(mode, async (input, transformed) => {
      const raw = await predict(input, infer);
      const alternate = await predict(transformed, infer);
      if (!raw || !alternate) throw Error("Missing inference");
      return [raw, alternate];
    });
    console.log(JSON.stringify({ backend, ...result }, null, 2));
  } finally {
    await release?.();
  }
}
