/// <reference types="node" />
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { contextTargets, suffixes, type ContextTarget } from "./matched-context.ts";
import { resolvedMask, targetMask } from "./matched-study.ts";
import { replayRuntime } from "./semantic-replay.ts";

const totals = () => ({
  targets: 0,
  comparisons: 0,
  masksChanged: 0,
  targetsChanged: 0,
  fullToNone: 0,
  noneToFull: 0,
  corrected: 0,
  regressed: 0,
  nativeErrors: 0,
  wasmErrors: 0,
  stableBoth: 0,
  unstableBoth: 0,
  unstableNativeOnly: 0,
  unstableWasmOnly: 0,
  nativeRepeatChanges: 0,
  wasmRepeatChanges: 0,
  differentRaw: 0,
  sameRawNewGeometry: 0,
  scoresOnly: 0,
});
type Totals = ReturnType<typeof totals>;
const geometry = (entries: Prediction[]) =>
  JSON.stringify(entries.map(({ start, end, detector, type }) => [start, end, detector, type]));

const observe = async (target: ContextTarget, input: string, entries: Prediction[]) => ({
  raw: targetMask(target, entries),
  resolved: await resolvedMask(target, input, entries),
  geometry: geometry(entries),
  predictions: digest(entries),
});
type Reading = Awaited<ReturnType<typeof observe>>;
type Pair = { native: Reading; wasm: Reading };
type Stage = "raw" | "resolved";

const changes = (values: string[]) => new Set(values).size > 1;

const compareCondition = (
  group: Totals,
  stage: Stage,
  { native, wasm }: Pair,
  expected: string,
) => {
  const a = native[stage],
    b = wasm[stage];
  group.comparisons++;
  if (a !== expected) group.nativeErrors++;
  if (b !== expected) group.wasmErrors++;
  if (a === b) return;
  group.masksChanged++;
  if (!a.includes("0") && !b.includes("1")) group.fullToNone++;
  if (!a.includes("1") && !b.includes("0")) group.noneToFull++;
  if (a === expected) group.regressed++;
  if (b === expected) group.corrected++;
  if (native.raw !== wasm.raw) group.differentRaw++;
  else if (native.geometry !== wasm.geometry) group.sameRawNewGeometry++;
  else if (native.predictions !== wasm.predictions) group.scoresOnly++;
  else throw Error("Different decisions on identical predictions");
};

const compare = (group: Totals, stage: Stage, pairs: Pair[], expected: string) => {
  group.targets++;
  const first = pairs[0]!,
    repeat = pairs.at(-1)!;
  if (first.native[stage] !== repeat.native[stage]) group.nativeRepeatChanges++;
  if (first.wasm[stage] !== repeat.wasm[stage]) group.wasmRepeatChanges++;
  const rows = pairs.slice(0, -1);
  const nativeChanges = changes(rows.map((row) => row.native[stage]));
  const wasmChanges = changes(rows.map((row) => row.wasm[stage]));
  if (nativeChanges) group[wasmChanges ? "unstableBoth" : "unstableNativeOnly"]++;
  else group[wasmChanges ? "unstableWasmOnly" : "stableBoth"]++;
  const before = group.masksChanged;
  for (const pair of rows) compareCondition(group, stage, pair, expected);
  if (group.masksChanged > before) group.targetsChanged++;
};

export const runtimeComparison = (target: ContextTarget, pairs: Pair[]) => {
  if (pairs.length !== suffixes.length + 1)
    throw Error("Expected one pair per suffix plus a repeat");
  const expected = (target.role === "technical" ? "0" : "1").repeat(target.end - target.start);
  const raw = totals(),
    resolved = totals();
  compare(raw, "raw", pairs, expected);
  compare(resolved, "resolved", pairs, expected);
  return { raw, resolved };
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;

export type RuntimeCondition = {
  target: ContextTarget;
  input: string;
  native: Prediction[];
  wasm: Prediction[];
  pair: Pair;
};

export const runtimeStudy = async (
  targets: ContextTarget[],
  native: Infer,
  wasm: Infer,
  inspect?: (condition: RuntimeCondition) => Promise<void>,
) => {
  const groups: Record<string, Totals> = {};
  const conditions = [...suffixes, suffixes[0]!];
  const hashes: string[] = [];
  for (const target of targets) {
    const pairs: Pair[] = [];
    for (const suffix of conditions) {
      const input = target.input + suffix;
      const a = await native(input, hashes.length);
      const b = await wasm(input, hashes.length);
      if (!a || !b) throw Error("Incomplete prediction pair at " + target.id);
      const pair = {
        native: await observe(target, input, a),
        wasm: await observe(target, input, b),
      };
      if (inspect && pairs.length < suffixes.length)
        await inspect({ target, input, native: a, wasm: b, pair });
      hashes.push(digest(pair));
      pairs.push(pair);
    }
    const result = runtimeComparison(target, pairs);
    for (const key of ["all", "role/" + target.role, "layout/" + target.layout]) {
      for (const [stage, counts] of Object.entries(result)) {
        const group = (groups[stage + "/" + key] ??= totals());
        for (const name of Object.keys(group) as (keyof Totals)[]) group[name] += counts[name];
      }
    }
  }
  return { corpus: digest([targets, conditions]), decisions: digest(hashes), groups };
};

if (import.meta.main) {
  const [id, ...extra] = process.argv.slice(2);
  if ((id !== "desktop" && id !== "demo") || extra.length) throw Error("Expected desktop or demo");
  const native = await replayRuntime(id);
  try {
    const wasm = await replayRuntime(id === "desktop" ? "wasm" : "demo-wasm");
    try {
      const study = await runtimeStudy(
        contextTargets(),
        (input) => predict(input, native.infer),
        (input) => predict(input, wasm.infer),
      );
      console.log(JSON.stringify({ id, ...study }, null, 2));
    } finally {
      await wasm.release?.();
    }
  } finally {
    await native.release?.();
  }
}
