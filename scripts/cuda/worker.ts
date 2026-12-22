import { mkdirSync } from "node:fs";
import { once } from "node:events";
import { credits } from "./credits.ts";
import { load } from "./runtime.ts";
import type { Job } from "./plan.ts";
type Runtime = Awaited<ReturnType<typeof load>>;
const group = (runtime: Runtime, inputs: Job["inputs"]) => {
  const start = performance.now();
  return Promise.allSettled(
    inputs.map(async ({ index, input }) => {
      const row = await runtime.predict(input);
      return { index, ...row, ms: performance.now() - start };
    }),
  );
};
export type Row = Extract<
  Awaited<ReturnType<typeof group>>[number],
  { status: "fulfilled" }
>["value"];
export interface Chunk {
  rows: Row[];
  failures: number;
  started: number;
}
export interface Stats {
  started: number;
  ended: number;
  sizes: number[];
  actual: number;
  padded: number;
  maxTokens: number;
}
const send = (data: Chunk | Stats) =>
  new Promise<void>((resolve, reject) => {
    process.send!(data, (error: Error | null) => (error ? reject(error) : resolve()));
  });
const clock = () => performance.timeOrigin + performance.now();

const measure = async (job: Job, runtime: Runtime) => {
  const { inputs, batch } = job;
  const flow = credits(job.pending);
  if (job.pending) process.on("message", flow.release);
  const started = clock();
  for (let i = 0; i < inputs.length; i += batch) {
    if (job.pending) await flow.acquire();
    const before = clock();
    const results = await group(runtime, inputs.slice(i, i + batch));
    const rows = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    await send({ rows, failures: results.length - rows.length, started: before } satisfies Chunk);
  }
  if (job.pending) {
    await flow.drain();
    process.off("message", flow.release);
  }
  const tokens = runtime.tokens;
  await send({
    started,
    ended: clock(),
    sizes: runtime.sizes,
    actual: tokens.reduce((n, t) => n + t.actual, 0),
    padded: tokens.reduce((n, t) => n + t.padded, 0),
    maxTokens: tokens.reduce((n, t) => Math.max(n, t.padded), 0),
  } satisfies Stats);
};

const main = async () => {
  const [job] = (await once(process, "message")) as [Job];
  mkdirSync(job.dir);
  const start = performance.now();
  const runtime = await load(job);
  try {
    const loadMs = performance.now() - start;
    const warm = job.inputs.slice(0, job.batch);
    const before = performance.now();
    const first = await group(runtime, warm);
    const firstMs = performance.now() - before;
    const operators = runtime.profile();
    const again = performance.now();
    const second = await group(runtime, warm);
    const secondMs = performance.now() - again;
    if ([...first, ...second].some((r) => r.status === "rejected")) throw Error("Warmup failed");
    runtime.sizes.length = 0;
    runtime.tokens.length = 0;
    const ready = once(process, "message");
    process.send!({ pid: process.pid, loadMs, firstMs, secondMs, operators });
    await ready;
    await measure(job, runtime);
  } finally {
    await runtime.release();
    process.disconnect();
  }
};
await main();
