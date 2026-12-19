/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { runtimeStudy, type RuntimeCondition } from "./context-runtime.ts";
import { contextTargets, suffixes, type ContextTarget } from "./matched-context.ts";
import { resolvedMask } from "./matched-study.ts";
import { replayRuntime } from "./semantic-replay.ts";

const defaults = resolveConfig();
const policies = [0.4, 0.45, 0.475, 0.49, 0.5, 0.51, 0.525, 0.55, 0.6].map((cutoff) => ({
  cutoff,
  config: {
    ...defaults,
    detectors: defaults.detectors.map((detector) =>
      detector.kind === "semantic" && detector.id === "org"
        ? { ...detector, loneThreshold: cutoff }
        : detector,
    ),
  },
}));

const standalone = (id: string) => {
  const detector = defaults.detectors.find((entry) => entry.id === id);
  return detector?.kind === "semantic" ? detector.loneThreshold : undefined;
};

const intervention = async (row: RuntimeCondition, index: number) => {
  const { target, input, pair, native, wasm } = row;
  const left = native[index]!,
    right = wasm[index]!;
  const cutoff = standalone(left.detector);
  const replace = (entries: Prediction[], score: number) => {
    const changed = entries.slice();
    changed[index] = { ...entries[index]!, score };
    return resolvedMask(target, input, changed);
  };
  const forward = (await replace(native, right.score)) === pair.wasm.resolved;
  const reverse = (await replace(wasm, left.score)) === pair.native.resolved;
  const straddles =
    cutoff !== undefined &&
    Math.min(left.score, right.score) < cutoff &&
    Math.max(left.score, right.score) >= cutoff;
  const boundary = async (entries: Prediction[]) => {
    if (!straddles || cutoff === undefined) return false;
    const below = await replace(entries, cutoff - 1e-8);
    const at = await replace(entries, cutoff);
    const lower = left.score < cutoff ? pair.native : pair.wasm;
    const upper = left.score < cutoff ? pair.wasm : pair.native;
    return below === lower.resolved && at === upper.resolved;
  };
  const nativeBoundary = await boundary(native);
  const wasmBoundary = await boundary(wasm);
  return {
    index,
    detector: left.detector,
    overlap: left.start < target.end && left.end > target.start,
    native: left.score,
    wasm: right.score,
    forward,
    reverse,
    cutoff,
    straddles,
    nativeBoundary,
    wasmBoundary,
  };
};

export const scoreSwaps = async (row: RuntimeCondition) => {
  const { pair, native, wasm } = row;
  if (pair.native.resolved === pair.wasm.resolved || pair.native.geometry !== pair.wasm.geometry)
    return;
  const trials = [];
  for (const [index, hit] of native.entries()) {
    if (hit.score !== wasm[index]!.score) trials.push(await intervention(row, index));
  }
  if (!trials.length) throw Error("No score differs for " + row.target.id);
  return trials;
};

export const compareMasks = (before: string, after: string, technical: boolean) => {
  if (before.length !== after.length) throw Error("Mismatched mask widths");
  let loses = false,
    gains = false;
  for (let index = 0; index < before.length; index++) {
    if (before[index] === after[index]) continue;
    if (before[index] === "1") loses = true;
    else gains = true;
  }
  return {
    changed: Number(before !== after),
    exposed: Number(!technical && loses),
    covered: Number(!technical && gains),
    addedTechnical: Number(technical && gains),
    restoredTechnical: Number(technical && loses),
  };
};

const totals = () => ({
  conditions: 0,
  disagreements: 0,
  removed: 0,
  introduced: 0,
  native: compareMasks("", "", false),
  wasm: compareMasks("", "", false),
});

type Totals = ReturnType<typeof totals>;
const add = (group: Totals, row: RuntimeCondition, native: string, wasm: string) => {
  const { pair, target } = row;
  const previous = pair.native.resolved !== pair.wasm.resolved;
  group.conditions++;
  group.disagreements += Number(native !== wasm);
  group.removed += Number(previous && native === wasm);
  group.introduced += Number(!previous && native !== wasm);
  for (const side of ["native", "wasm"] as const) {
    const next = side === "native" ? native : wasm;
    const delta = compareMasks(pair[side].resolved, next, target.role === "technical");
    for (const key of Object.keys(delta) as (keyof typeof delta)[]) group[side][key] += delta[key];
  }
};

type Infer = Parameters<typeof runtimeStudy>[1];
type Swap = {
  id: string;
  role: string;
  suffix: number;
  trials: Awaited<ReturnType<typeof intervention>>[];
};
export const cutoffStudy = async (
  targets: ContextTarget[],
  nativeInfer: Infer,
  wasmInfer: Infer,
) => {
  const groups: Record<string, Totals> = {};
  const decisions: string[] = [];
  const swaps: Swap[] = [];
  const baseline = await runtimeStudy(targets, nativeInfer, wasmInfer, async (row) => {
    const { input, target } = row;
    const trials = await scoreSwaps(row);
    if (trials)
      swaps.push({
        id: target.id,
        role: target.role,
        suffix: decisions.length % suffixes.length,
        trials,
      });
    const masks = [];
    for (const { cutoff, config } of policies) {
      const native = await resolvedMask(target, input, row.native, config);
      const wasm = await resolvedMask(target, input, row.wasm, config);
      if (
        cutoff === 0.5 &&
        (native !== row.pair.native.resolved || wasm !== row.pair.wasm.resolved)
      )
        throw Error("Default failed to reproduce at " + target.id);
      for (const key of ["all", target.role])
        add((groups[cutoff + "/" + key] ??= totals()), row, native, wasm);
      masks.push([native, wasm]);
    }
    decisions.push(digest(masks));
  });
  return { baseline, swaps, masks: digest(decisions), groups };
};

if (import.meta.main) {
  const native = await replayRuntime("desktop");
  try {
    const wasm = await replayRuntime("wasm");
    try {
      const result = await cutoffStudy(
        contextTargets(),
        (input) => predict(input, native.infer),
        (input) => predict(input, wasm.infer),
      );
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await wasm.release?.();
    }
  } finally {
    await native.release?.();
  }
}
