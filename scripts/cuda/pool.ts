import { fork } from "node:child_process";
import { once } from "node:events";
import type { Job } from "./plan.ts";
import type { Chunk, Stats } from "./worker.ts";

type Consume = (job: Job, chunk: Chunk) => Promise<void>;
const launch = (job: Job, index: number, consume: Consume) => {
  const child = fork("scripts/cuda/worker.ts", [], {
    execArgv: ["--import", "./scripts/record-timing.ts"],
    env: {
      ...process.env,
      NVIDIA_TF32_OVERRIDE: job.tf32Override ?? undefined,
      LESHY_RUN: process.env.LESHY_RUN + "-w" + index,
      OMP_NUM_THREADS: "1",
      OPENBLAS_NUM_THREADS: "1",
      MKL_NUM_THREADS: "1",
    },
  });
  const ready = new Promise<unknown>((resolve, reject) => {
    child.once("message", resolve);
    child.once("error", reject);
    child.once("exit", () => reject(Error("Worker failed before warmup")));
  });
  const exit = once(child, "close");
  child.send(job);
  const begin = async () => {
    let pending = Promise.resolve();
    let failure: unknown;
    let stats: Stats | undefined;
    child.on("message", (message: Chunk | Stats) => {
      if ("sizes" in message) stats = message;
      else
        pending = pending
          .then(() => consume(job, message))
          .catch((error) => {
            failure = error;
          })
          .then(() => {
            if (job.pending) child.send("ack");
          });
    });
    child.send("go");
    const [code] = await exit;
    await pending;
    if (failure) throw failure;
    if (code !== 0 || !stats) throw Error("Incomplete worker");
    return stats;
  };
  return { child, ready, begin };
};

export const execute = async (jobs: Job[], consume: Consume) => {
  const pool = jobs.map((job, i) => launch(job, i, consume));
  try {
    const warmup = await Promise.all(pool.map((worker) => worker.ready));
    const started = performance.timeOrigin + performance.now();
    const stats = await Promise.all(pool.map((worker) => worker.begin()));
    return { warmup, started, stats };
  } finally {
    for (const { child } of pool) if (child.exitCode === null && !child.signalCode) child.kill();
  }
};
