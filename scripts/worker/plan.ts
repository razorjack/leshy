import { availableParallelism, cpus, totalmem } from "node:os";
import { readFileSync } from "node:fs";
import { backends, type Backend } from "../benchmark/v1/models.ts";
import { digest } from "../climb/score.ts";
import { sources } from "../climb/identity.ts";

export type Suite = "pilot" | "race" | "screen" | "regression";
export type Adapter = Backend | "rules";
export const adapters: Adapter[] = ["rules", ...(Object.keys(backends) as Backend[])];
export const paired = (suite: Suite) => suite === "pilot" || suite === "race";

export const budget = (workers: number, threads: number, capacity = availableParallelism()) => {
  if (
    ![workers, threads].every((n) => Number.isSafeInteger(n) && n > 0) ||
    workers * threads > capacity
  )
    throw Error(
      "Set positive worker and thread counts within the available logical CPUs: " + capacity,
    );
  return { workers, threads };
};

export const runDirectory = (name: string) => {
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(name)) throw Error("Invalid worker run name");
  return ".benchmark/workers/" + name;
};

export const hardware = () => ({
  cpu: cpus()[0]?.model,
  logical: cpus().length,
  available: availableParallelism(),
  ram: totalmem(),
  node: process.version,
  os: process.platform,
  arch: process.arch,
  ort: JSON.parse(readFileSync("node_modules/onnxruntime-node/package.json", "utf8"))
    .version as string,
});

export const sourceHash = () =>
  sources([
    "scripts/worker",
    "scripts/record-timing.ts",
    "scripts/race",
    "scripts/climb",
    "scripts/cuda",
    "scripts/benchmark",
    "scripts/spike",
    "src/core",
    "tests/fixtures",
    "leshy.config.ts",
    "package.json",
    "package-lock.json",
    "docs/evaluation/v1/runtime.csv",
    "docs/evaluation/v1/models.sha256",
  ]);

export interface Task {
  index: number;
  start: number;
  end: number;
  model: Adapter | "pair";
}
export const tasks = (suite: Suite, size: number): Task[] => {
  if (!Number.isSafeInteger(size) || size <= 0) throw Error("Empty worker batch");
  if (!paired(suite))
    return adapters.map((model, index) => ({ index, start: 0, end: size, model }));
  const block = suite === "pilot" ? 8 : 96;
  return Array.from({ length: Math.ceil(size / block) }, (_, index) => ({
    index,
    start: index * block,
    end: Math.min(size, (index + 1) * block),
    model: "pair",
  }));
};

export const seal = <T>(key: string, task: Task, value: T) => ({
  value,
  checksum: digest([key, task, value]),
});

export const unseal = <T>(key: string, task: Task, item: ReturnType<typeof seal<T>>) => {
  if (item.checksum !== digest([key, task, item.value]))
    throw Error("Invalid checkpoint " + task.index);
  return item.value;
};
