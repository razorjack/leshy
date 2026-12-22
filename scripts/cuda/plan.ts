import { budget } from "../worker/plan.ts";
import type { Model } from "../race/pipeline.ts";

export const directory = (name: string) => {
  if (!/^[a-z0-9][a-z0-9_-]{0,60}$/.test(name)) throw Error("Invalid run name");
  return ".benchmark/cuda-runs/" + name;
};

export interface Lane {
  model: Model;
  device: "cpu" | "cuda";
  batch: number;
  threads: number;
  fp32: boolean;
  tokenBudget: number;
  pending: number;
  order: "original" | "length" | "balanced" | "global";
}
export type Input = { input: string; index: number };
export interface Job extends Lane {
  inputs: Input[];
  dir: string;
  tf32Override: string | null;
}

const parse = (args: string[]) => {
  const [
    variant,
    backend,
    suite,
    size,
    count,
    intra,
    order = "original",
    tokens = "0",
    queue = "0",
    ...extra
  ] = args;
  if (
    !suite ||
    !["sample", "development", "stress", "pilot", "boundary"].includes(suite) ||
    extra.length
  )
    throw Error(
      "Use MODEL BACKEND SUITE BATCH WORKERS THREADS [ORDER [TOKEN_BUDGET [MAX_PENDING]]]",
    );
  if (order !== "original" && order !== "length" && order !== "balanced" && order !== "global")
    throw Error("Invalid order");
  if (backend !== "cpu" && backend !== "cuda" && backend !== "strict")
    throw Error("Use cpu, cuda or strict");
  return { variant, backend, suite, size, count, intra, order, tokens, queue } as const;
};

const limits = (args: ReturnType<typeof parse>, capacity?: number) => {
  const { variant, size, tokens, count, intra, backend } = args;
  const fp32 = variant === "gliner-fp32";
  const model = fp32 ? "gliner" : variant;
  if (model !== "nym" && model !== "gliner" && model !== "pair") throw Error("Invalid model");
  const batch = Number(size),
    tokenBudget = Number(tokens);
  if (![1, 2, 4, 8, 16, 32, 64].includes(batch) || ![0, 1024, 2048, 4096].includes(tokenBudget))
    throw Error("Invalid batch or budget");
  if (model === "gliner" && (batch > 4 || tokenBudget))
    throw Error("GLiNER supports up to four documents and no token budget");
  if (batch > 16 && !tokenBudget) throw Error("Set a token budget above batch size 16");
  const { workers, threads } = budget(Number(count), Number(intra), capacity);
  if (workers > 16) throw Error("Use at most 16 CPU processes");
  const cuda = backend !== "cpu";
  const pending = Number(args.queue);
  if (![0, 1, 2, 4, 8].includes(pending) || (pending && (!cuda || model !== "nym")))
    throw Error("Use 1, 2, 4 or 8 pending groups for standalone CUDA Nym");
  if (cuda && model !== "pair" && workers !== 1) throw Error("Use a single GPU process");
  return { workers, threads, batch, tokenBudget, pending, model, fp32, cuda } as const;
};

export const plan = (args: string[], capacity?: number) => {
  const parsed = parse(args);
  const { order, suite, backend, variant } = parsed;
  const { workers, threads, batch, tokenBudget, pending, model, fp32, cuda } = limits(
    parsed,
    capacity,
  );
  const lanes: Lane[] = [];
  if (model === "pair") {
    if (!cuda && workers % 2) throw Error("CPU pair needs even worker count");
    const half = cuda ? workers : workers / 2;
    for (let i = 0; i < half; i++)
      lanes.push({
        model: "gliner",
        device: "cpu",
        batch: 1,
        threads,
        fp32: false,
        tokenBudget: 0,
        pending: 0,
        order: "global",
      });
    if (cuda) budget(workers * threads + 2, 1, capacity);
  }
  const total = model === "pair" && cuda ? workers + 1 : workers;
  while (lanes.length < total)
    lanes.push({
      model: model === "pair" ? "nym" : model,
      device: cuda ? "cuda" : "cpu",
      batch,
      threads: model === "pair" && cuda ? 2 : threads,
      fp32,
      tokenBudget,
      pending,
      order,
    });
  return { suite, lanes, backend, variant };
};

const byLength = (a: Input, b: Input) => b.input.length - a.input.length;
const blocks = (inputs: Input[], descending: boolean) => {
  const rows: Input[] = [];
  for (let i = 0; i < inputs.length; i += 256) {
    const block = inputs.slice(i, i + 256);
    if (descending) block.sort(byLength);
    else block.sort((a, b) => a.input.length - b.input.length);
    rows.push(...block);
  }
  return rows;
};

// Repeated blocks can assign every long outlier to the same worker.
// Distribute one globally sorted list in alternating directions.
const direct = (inputs: Input[], order: Lane["order"], shards: Input[][]) => {
  const count = shards.length;
  let rows = inputs;
  if (order === "balanced") rows = blocks(inputs, true);
  if (order === "global") rows = [...inputs].sort(byLength);
  rows.forEach((row, i) => {
    const reverse = order === "global" && Math.floor(i / count) % 2 === 1;
    const slot = i % count;
    shards[reverse ? count - slot - 1 : slot]!.push(row);
  });
};

export const distribute = (inputs: Input[], lanes: Lane[]) => {
  const assignments = lanes.map(() => [] as Input[]);
  for (const model of ["gliner", "nym"] as const) {
    const indices = lanes.flatMap((lane, i) => (lane.model === model ? [i] : []));
    if (!indices.length) continue;
    const { order } = lanes[indices[0]!]!;
    direct(
      inputs,
      order,
      indices.map((i) => assignments[i]!),
    );
    if (order === "length")
      for (const i of indices) assignments[i] = blocks(assignments[i]!, false);
  }
  return assignments;
};

export const preset = (args: string[]) => {
  const [model, backend, suite, count, ...extra] = args;
  if (
    !suite ||
    extra.length ||
    (model !== "nym" && model !== "pair") ||
    (backend !== "cpu" && backend !== "strict")
  )
    throw Error("Use run NAME nym|pair cpu|strict SUITE [WORKERS]");
  const workers = count ?? (model === "pair" ? "2" : "1");
  if (backend === "cpu") return [model, backend, suite, "1", workers, "1", "global"];
  if (model === "pair") return [model, backend, suite, "16", workers, "1", "length"];
  return [model, backend, suite, "64", workers, "2", "length", "2048"];
};
