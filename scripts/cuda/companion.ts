import { mkdirSync } from "node:fs";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { digest } from "../climb/score.ts";
import { corpus } from "./corpus.ts";
import { directory } from "./plan.ts";
import { load } from "./runtime.ts";
import { compare, hashes } from "./results.ts";
import { resolver, type Resolved } from "./replay.ts";
import { exposure } from "./audit.ts";

const pilot = corpus("pilot");
const words = (index: number) =>
  Array.from(new WordSplitter().split(condense(pilot[index]!.input).text)).length;
const pairs = (solo: Resolved[]) => {
  const result = [];
  for (const [i, left] of solo.entries()) {
    if (left.windows.length !== 1 || left.windows[0]! > 100) continue;
    const j = solo.findIndex(
      (right, k) =>
        right.feeds !== left.feeds &&
        right.windows.length === 1 &&
        left.windows[0] === right.windows[0] &&
        words(i) === words(k),
    );
    if (j !== -1) result.push([i, j] as const);
  }
  if (!result.length) throw Error("No matching single-window inputs");
  return result;
};

const study = async (runtime: Awaited<ReturnType<typeof load>>) => {
  const engine = await resolver("gliner");
  const read = async (indices: number[], target: number, index: number) => {
    const outputs = await Promise.all(indices.map((i) => runtime.predict(pilot[i]!.input)));
    return engine.resolve(pilot[indices[target]!]!, { ...outputs[target]!, index, ms: 0 });
  };
  const solo: Resolved[] = [];
  for (let i = 0; i < pilot.length; i++) solo.push(await read([i], 0, i));
  const baseline: Resolved[] = [],
    duplicates: Resolved[] = [],
    neighbors: Resolved[] = [],
    reversed: Resolved[] = [],
    repeat: Resolved[] = [];
  for (const [index, [i, j]] of pairs(solo).entries()) {
    baseline.push({ ...solo[i]!, index });
    duplicates.push(await read([i, i], 0, index));
    neighbors.push(await read([i, j], 0, index));
    reversed.push(await read([j, i], 1, index));
    repeat.push(await read([i], 0, index));
  }
  const delta = (a: Resolved[], b: Resolved[]) => ({ ...compare(a, b), impact: exposure(a, b, 0) });
  return {
    pilot: hashes(solo),
    targets: hashes(baseline),
    repeated: delta(baseline, repeat),
    duplicated: delta(baseline, duplicates),
    differentNeighbor: delta(duplicates, neighbors),
    switchedSlots: delta(neighbors, reversed),
  };
};

const device = process.argv[2];
if (device !== "cpu" && device !== "cuda") throw Error("Select cpu or cuda");
const dir = directory(process.env.LESHY_RUN ?? "");
mkdirSync(".benchmark/cuda-runs", { recursive: true });
mkdirSync(dir);
const runtime = await load({
  dir,
  model: "gliner",
  fp32: false,
  device,
  batch: 2,
  threads: 2,
  tokenBudget: 0,
});
try {
  await runtime.predict(pilot[0]!.input);
  const profile = runtime.profile();
  console.log(
    JSON.stringify(
      {
        device,
        override: process.env.NVIDIA_TF32_OVERRIDE ?? null,
        corpus: digest(pilot),
        profile,
        ...(await study(runtime)),
      },
      null,
      2,
    ),
  );
} finally {
  await runtime.release();
}
