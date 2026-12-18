/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import {
  arch,
  availableParallelism,
  cpus,
  freemem,
  loadavg,
  platform,
  release,
  totalmem,
} from "node:os";
import { isMainThread } from "node:worker_threads";

const sha256 = (file: string | URL) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

const sample = () => {
  const ticks = cpus().reduce(
    (sum, { times }) => {
      sum.idle += times.idle;
      sum.total += times.idle + times.user + times.nice + times.sys + times.irq;
      return sum;
    },
    { idle: 0, total: 0 },
  );
  return {
    at: new Date().toISOString(),
    elapsedMs: performance.now(),
    ticks,
    processCpuUs: process.cpuUsage(),
    load: platform() === "win32" ? null : loadavg(),
    freeBytes: freemem(),
    rssBytes: process.memoryUsage.rss(),
  };
};

const record = () => {
  const run = process.env.LESHY_RUN;
  if (!run || !/^[a-z0-9][a-z0-9_-]{0,80}$/.test(run))
    throw new Error("Set LESHY_RUN to a short benchmark identifier");
  const condition = process.env.LESHY_LOAD ?? "unknown";
  if (!["quiet", "shared", "unknown"].includes(condition))
    throw new Error("LESHY_LOAD must be quiet, shared or unknown");
  const runner = process.argv[1];
  if (!runner) throw new Error("Preload the recorder with a Node script");
  const hardware = cpus();
  const header = {
    run,
    condition,
    head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    dirty: execFileSync("git", ["status", "--porcelain"]).length > 0,
    node: process.version,
    platform: platform(),
    kernel: release(),
    arch: arch(),
    cpu: hardware[0]?.model,
    logicalCpus: hardware.length,
    parallelism: availableParallelism(),
    ramBytes: totalmem(),
    lockSha256: sha256("package-lock.json"),
    runnerSha256: sha256(runner),
    recorderSha256: sha256(new URL(import.meta.url)),
  };
  mkdirSync(".benchmark/timings", { recursive: true });
  const dir = mkdtempSync(".benchmark/timings/" + run + "-");
  const write = (value: object) =>
    appendFileSync(dir + "/conditions.jsonl", JSON.stringify(value) + "\n", { mode: 0o600 });
  console.error("Timing records in " + dir);
  write({ ...header, ...sample() });
  // Keep partial measurements after interruptions without keeping the runner alive.
  const interval = setInterval(() => write(sample()), 1000).unref();
  process.once("exit", (exitCode) => {
    clearInterval(interval);
    write({ exitCode, ...sample() });
  });
};

if (isMainThread) record();
