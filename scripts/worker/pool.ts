import { fork, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { release } from "node:os";
import { digest } from "../climb/score.ts";
import type { Case } from "../climb/data.ts";
import {
  budget,
  hardware,
  paired,
  runDirectory,
  seal,
  sourceHash,
  tasks,
  unseal,
  type Suite,
  type Task,
} from "./plan.ts";
import type { Result } from "./work.ts";

interface Options {
  suite: Suite;
  name: string;
  workers: number;
  threads: number;
}
const save = (path: string, value: unknown) => {
  writeFileSync(path + ".tmp", JSON.stringify(value) + "\n", { mode: 0o600 });
  renameSync(path + ".tmp", path);
};

const manifest = (options: Options, rows: Case[]) => ({
  ...options,
  host: hardware(),
  kernel: release(),
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  source: sourceHash(),
  corpus: digest(rows),
  size: rows.length,
  weights: digest(readFileSync("docs/evaluation/v1/models.sha256", "utf8")),
  load: process.env.LESHY_LOAD ?? "unknown",
});

const send = (child: ChildProcess, task: Task, rows: Case[], threads: number) =>
  new Promise<Result>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      child.off("exit", failed);
      child.off("error", failed);
      child.off("message", received);
    };
    const failed = () => {
      stop();
      reject(Error("Worker failed at task " + task.index));
    };
    const received = ({ value }: { value: Result }) => {
      stop();
      resolve(value);
    };
    const timer = setTimeout(failed, 30 * 60 * 1000);
    child.once("message", received);
    child.once("error", failed);
    child.once("exit", failed);
    child.send({ task, rows: rows.slice(task.start, task.end), threads }, (error) => {
      if (error) failed();
    });
  });

export const schedule = async <T>(
  pending: T[],
  workers: number,
  run: (take: () => T | undefined) => Promise<void>,
) => {
  let next = 0;
  let stopped = false;
  const lane = async () => {
    try {
      while (!stopped && next < pending.length)
        await run(() => (stopped ? undefined : pending[next++]));
    } catch (error) {
      stopped = true;
      throw error;
    }
  };
  const outcomes = await Promise.allSettled(Array.from({ length: workers }, lane));
  for (const result of outcomes) if (result.status === "rejected") throw result.reason;
};

const execute = async (options: Options, rows: Case[], dir: string, key: string) => {
  const planned = tasks(options.suite, rows.length);
  const path = (task: Task) => dir + "/" + task.index + ".json";
  const read = (task: Task) =>
    unseal<Result>(key, task, JSON.parse(readFileSync(path(task), "utf8")));
  const pending = planned.filter((task) => {
    if (!existsSync(path(task))) return true;
    read(task);
    return false;
  });
  const began = performance.now();
  await schedule(pending, options.workers, async (take) => {
    const child = fork("scripts/worker/child.ts", [], {
      execArgv: ["--import", "./scripts/record-timing.ts"],
      env: {
        ...process.env,
        LESHY_RUN: "worker-" + options.name,
        OMP_NUM_THREADS: "1",
        OPENBLAS_NUM_THREADS: "1",
        MKL_NUM_THREADS: "1",
      },
    });
    const exit = new Promise<number | null>((resolve) => child.once("exit", resolve));
    try {
      let task = take();
      while (task) {
        const result = await send(child, task, rows, options.threads);
        save(path(task), seal(key, task, result));
        if (!paired(options.suite)) break;
        task = take();
      }
      child.disconnect();
      if ((await exit) !== 0) throw Error("Worker exited unsuccessfully");
    } finally {
      if (child.exitCode === null && !child.signalCode) child.kill();
    }
  });
  return {
    results: planned.map(read),
    elapsedMs: Math.round(performance.now() - began),
    reused: planned.length - pending.length,
    jobs: planned.length,
  };
};

export const runPool = async (options: Options, rows: Case[]) => {
  const { workers, threads, suite, name } = options;
  budget(workers, threads);
  if (workers > 1 && process.env.LESHY_LOAD === "quiet")
    throw Error("Concurrent workers cannot produce quiet latency measurements");
  const dir = runDirectory(name);
  if (workers > tasks(suite, rows.length).length) throw Error("More workers than tasks");
  const required = workers * (paired(suite) ? 2 : 3) * 1024 ** 3;
  if (process.availableMemory() < required)
    throw Error("Insufficient available memory, reduce workers");
  mkdirSync(dir, { recursive: true });
  const lock = dir + "/lock";
  mkdirSync(lock);
  try {
    writeFileSync(lock + "/pid", String(process.pid));
    const meta = manifest(options, rows);
    const key = digest(meta);
    const file = dir + "/manifest.json";
    if (existsSync(file)) {
      if (digest(JSON.parse(readFileSync(file, "utf8"))) !== key)
        throw Error("Run identity changed, use a fresh name");
    } else save(file, meta);
    const { results, ...progress } = await execute(options, rows, dir, key);
    if (digest(manifest(options, rows)) !== key) throw Error("Sources changed during run");
    return { results, meta, progress };
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
};
