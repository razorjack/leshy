import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import type { Model } from "../race/pipeline.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { corpus } from "./corpus.ts";
import { plan, directory, distribute, type Job } from "./plan.ts";
import { execute } from "./pool.ts";
import { resolver, type Resolved, type Resolver } from "./replay.ts";
import { distribution, hashes } from "./results.ts";
import type { Chunk, Stats } from "./worker.ts";

const save = (path: string, data: unknown) =>
  writeFileSync(path, JSON.stringify(data) + "\n", { flag: "wx", mode: 0o600 });
const clock = () => performance.timeOrigin + performance.now();
type Output = Resolved & { latencyMs: number };
type Track = {
  engine: Resolver;
  rows: Output[];
  failedInference: number;
  failedResolution: number;
};

const sink = (cases: Case[], track: Track) => async (chunk: Chunk) => {
  track.failedInference += chunk.failures;
  for (const row of chunk.rows) {
    try {
      const result = await track.engine.resolve(cases[row.index]!, row);
      track.rows.push({ ...result, latencyMs: clock() - chunk.started });
    } catch {
      track.failedResolution++;
    }
  }
};

const windows = (stats: Stats[]) => {
  const histogram: Record<number, number> = {};
  for (const pass of stats)
    for (const size of pass.sizes) histogram[size] = (histogram[size] ?? 0) + 1;
  return {
    histogram,
    actualTokens: stats.reduce((n, r) => n + r.actual, 0),
    paddedTokens: stats.reduce((n, r) => n + r.padded, 0),
    maxPaddedTokens: Math.max(...stats.map((r) => r.maxTokens)),
    started: Math.min(...stats.map((r) => r.started)),
    ended: Math.max(...stats.map((r) => r.ended)),
  };
};

const finish = (track: Track, stats: Stats[], file: string, size: number) => {
  const { engine, rows } = track;
  rows.sort((a, b) => a.index - b.index);
  if (rows.length !== size || rows.some((row, i) => row.index !== i))
    throw Error("Invalid corpus order");
  const result = {
    counts: engine.counts,
    settings: engine.settings,
    hashes: hashes(rows),
    checksum: digest(rows),
    inferenceMs: distribution(rows.map((row) => row.ms)),
    latencyMs: distribution(rows.map((row) => row.latencyMs)),
    ...windows(stats),
  };
  save(file, rows);
  return result;
};

const collect = async (cases: Case[], jobs: Job[], dir: string) => {
  const tracks = new Map<Model, Track>();
  for (const { model } of jobs)
    if (!tracks.has(model))
      tracks.set(model, {
        engine: await resolver(model),
        rows: [],
        failedInference: 0,
        failedResolution: 0,
      });
  const consume = (job: Job, chunk: Chunk) => sink(cases, tracks.get(job.model)!)(chunk);
  const { started, stats, warmup } = await execute(jobs, consume);
  const drained = clock();
  const failures = Array.from(tracks, ([model, t]) => ({
    model,
    inference: t.failedInference,
    resolution: t.failedResolution,
  }));
  save(dir + "/failures.json", failures);
  if (failures.some((f) => f.inference || f.resolution))
    throw Error("Incomplete pass, see failures.json");
  const results = Object.fromEntries(
    Array.from(tracks, ([model, track]) => {
      const passes = stats.filter((_, i) => jobs[i]!.model === model);
      return [model, finish(track, passes, dir + "/" + model + ".json", cases.length)];
    }),
  );
  const ended = clock();
  return {
    started,
    drained,
    ended,
    warmup,
    failures,
    results,
    documentsPerSecond: (cases.length * 1000) / (ended - started),
    coldMs: performance.now(),
  };
};

const gpuInventory = () => {
  if (process.platform !== "linux" || process.arch !== "x64")
    throw Error("The CUDA research backend requires Linux x64 and the NVIDIA provider");
  const fields = "index,name,driver_version,memory.total,memory.free,utilization.gpu";
  const devices = execFileSync(
    "nvidia-smi",
    ["--query-gpu=" + fields, "--format=csv,noheader,nounits"],
    { encoding: "utf8", timeout: 10000 },
  ).trim();
  if (!devices) throw Error("No NVIDIA devices reported");
  return {
    fields,
    devices: devices.split("\n"),
    visible: process.env.CUDA_VISIBLE_DEVICES ?? null,
  };
};

export const run = async (args: string[]) => {
  const options = plan(args);
  const { suite, lanes, backend } = options;
  const gpu = backend === "cpu" ? null : gpuInventory();
  if (lanes.length > 1 && process.env.LESHY_LOAD === "quiet")
    throw Error("Concurrent workers cannot produce quiet latency measurements");
  if (process.availableMemory() < lanes.length * 2 * 1024 ** 3) throw Error("Insufficient memory");
  const name = process.env.LESHY_RUN ?? "";
  const dir = directory(name);
  mkdirSync(".benchmark/cuda-runs", { recursive: true });
  mkdirSync(dir);
  const cases = corpus(suite);
  const identity = {
    suite,
    corpus: digest(cases),
    source: sourceHash(),
    node: process.version,
    ort: hardware().ort,
  };
  const recipe = {
    name,
    identity,
    options,
    hardware: hardware(),
    size: cases.length,
    command: args,
    gpu,
    tf32Override: backend === "strict" ? "0" : (process.env.NVIDIA_TF32_OVERRIDE ?? null),
    load: process.env.LESHY_LOAD ?? "unknown",
  };
  save(dir + "/recipe.json", recipe);
  const assignments = distribute(
    cases.map(({ input }, index) => ({ input, index })),
    lanes,
  );
  const jobs = lanes.map((lane, i) => ({
    ...lane,
    tf32Override: recipe.tf32Override,
    inputs: assignments[i]!,
    dir: dir + "/" + i,
  }));
  const summary = { ...recipe, ...(await collect(cases, jobs, dir)) };
  if (sourceHash() !== identity.source) throw Error("Sources changed during run");
  save(dir + "/report.json", summary);
  return summary;
};
