import { strict as assert } from "node:assert";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { release } from "node:os";
import { promisify } from "node:util";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { sources, verifyWeights } from "../../climb/identity.ts";
import { digest } from "../../climb/score.ts";
import { adapters, hardware, sourceHash, type Adapter } from "../../worker/plan.ts";
import { close, select, takeTrace, webVersion } from "../runtime.ts";
import { aggregate, type Runs } from "./aggregate.ts";
import { readPanel, render, views, type Row, type View } from "./input.ts";
import { score, type Outcome, type Pair } from "./score.ts";
import type { Inference } from "../../benchmark/v1/inference.ts";

const { incidents, manifest } = readPanel();
const path = "scripts/edition2/panel";
const requested = process.argv[2];
if (requested === "manifest") {
  console.log(JSON.stringify(manifest, null, 2));
  process.exit(0);
}
assert(requested && /^[a-z0-9_-]+$/.test(requested));
assert.deepEqual(manifest, JSON.parse(readFileSync(path + "/manifest.json", "utf8")));
const dir = ".benchmark/edition2/" + requested;
const meta = {
  host: hardware(),
  kernel: release(),
  webVersion,
  source: sourceHash(),
  harness: sources([path, "scripts/edition2/runtime.ts"]),
  manifest: digest(manifest),
  weights: digest(readFileSync("docs/evaluation/v1/models.sha256", "utf8")),
  load: process.env.LESHY_LOAD,
  workers: 6,
  nativeThreads: 2,
  wasmThreads: 1,
};
assert.equal(meta.source, "265dafecb16fd82dacd075773fc442d2d88dedeb067d351361b1ea87982b78ad");
assert.equal(meta.host.node, "v24.18.0");
assert.equal(meta.host.ort, "1.27.0");
assert.equal(meta.webVersion, "1.27.0");
const key = digest(meta);
const webModels = new Set<Adapter>(["gliner-x-small", "gliner-multi-pii", "multilang", "baltic"]);
const floors = readFileSync("docs/evaluation/v1/runtime.csv", "utf8").split("\n");
const jobs = adapters.flatMap((model) => {
  const floor = Number(floors.find((row) => row.startsWith(model + ","))?.split(",")[1]);
  assert(floor >= 0 && floor <= 1);
  const variants = webModels.has(model) ? [true, false] : [false];
  return variants.flatMap((web) => {
    const track = (web ? "wasm-" : "") + model;
    const batches = [{ start: 0, end: incidents.length, styles: views.slice(0, 3) }];
    if (model === "rules" || model.startsWith("gliner"))
      for (let start = 0; start < incidents.length; start += 24)
        batches.push({ start, end: start + 24, styles: views.slice(3) });
    return batches.map((batch, i) => ({ model, track, web, floor, ...batch, id: track + "-" + i }));
  });
});
type Job = (typeof jobs)[number];
const config = resolveConfig();

const resolve = async (row: Row, job: Job, infer: Inference): Promise<Outcome> => {
  let spans;
  try {
    spans = (await infer(row.input)).filter((span) => span.score >= job.floor);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const omitted = row.marks.filter((m) => m.role !== "tech" && !m.ambiguous).length;
    if (error.message === "Benchmark input exceeds one window")
      return { failure: "length", omitted };
    if (
      /^(Nym token mismatch|Nym truncation|Unable to align model tokens|ByteLevel round trip failed)/u.test(
        error.message,
      )
    )
      return { failure: "alignment", omitted };
    throw error;
  }
  if (job.web) {
    const calls = takeTrace();
    if (job.styles.includes("early")) assert(calls.length >= 2);
  }
  const ranges = spans.map((s) => ({ start: s.start, end: s.end }));
  const result = await scrub(row.input, { config, semantic: async () => spans });
  return score(row, ranges, result.replacements, result.output);
};

const file = (job: Job) => dir + "/" + job.id + ".json";
const collect = async (job: Job) => {
  await verifyWeights(job.model);
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (job.web && specifier === "onnxruntime-node" && context.parentURL?.includes("/scripts/"))
        return { url: new URL("../runtime.ts", import.meta.url).href, shortCircuit: true };
      return next(specifier, context);
    },
  });
  const { load } = await import("../../benchmark/v1/inference.ts");
  hook.deregister();
  if (job.web) select("wasm1");
  const infer = await load(job.model, job.web ? 1 : 2);
  const result: Partial<Record<View, Pair[]>> = {};
  for (const view of job.styles) {
    const pairs = [];
    for (const incident of incidents.slice(job.start, job.end)) {
      const positive = await resolve(render(incident, "positive", view), job, infer);
      const clean = await resolve(render(incident, "clean", view), job, infer);
      pairs.push({ positive, clean });
    }
    result[view] = pairs;
  }
  if (job.web) await close();
  writeFileSync(file(job), JSON.stringify({ result, checksum: digest([key, job, result]) }), {
    flag: "wx",
    mode: 0o600,
  });
};

const read = (job: Job) => {
  const { result, checksum } = JSON.parse(readFileSync(file(job), "utf8"));
  assert.equal(checksum, digest([key, job, result]));
  assert.deepEqual(Object.keys(result), job.styles);
  for (const view of job.styles) assert.equal(result[view].length, job.end - job.start);
  return result as Partial<Record<View, Pair[]>>;
};
const summarize = () => {
  const runs: Runs = {};
  const fingerprints = [];
  for (const job of jobs) {
    const result = read(job);
    fingerprints.push(digest(result));
    const track = (runs[job.track] ??= {});
    for (const view of job.styles) {
      const pairs = (track[view] ??= []);
      assert.equal(pairs.length, job.start);
      pairs.push(...result[view]!);
    }
  }
  const report = aggregate(incidents, runs);
  assert.equal(report.summaries.length, 58);
  const envelope = {
    meta,
    tasks: jobs.length,
    observations: digest(fingerprints),
    report,
    checksum: digest(report),
  };
  const output = dir + "/report.json";
  if (existsSync(output)) assert.deepEqual(envelope, JSON.parse(readFileSync(output, "utf8")));
  else writeFileSync(output, JSON.stringify(envelope) + "\n", { flag: "wx" });
  console.log(jobs.length, envelope.checksum);
};
const run = async () => {
  const availableKiB = Number(
    /^MemAvailable:\s+(\d+)/mu.exec(readFileSync("/proc/meminfo", "utf8"))?.[1],
  );
  assert(meta.host.available >= 12 && availableKiB >= 18 * 1024 ** 2);
  assert(meta.host.cpu?.includes("5950X") && meta.host.os === "linux" && meta.load === "shared");
  const pending = jobs.filter((job) => {
    if (!existsSync(file(job))) return true;
    read(job);
    return false;
  });
  const worker = async () => {
    for (let job = pending.shift(); job; job = pending.shift()) {
      await promisify(execFile)(
        process.execPath,
        ["--import", "./scripts/record-timing.ts", process.argv[1]!, requested!, job.id],
        { env: { ...process.env, LESHY_RUN: requested + "-" + job.id } },
      );
      console.log(job.id);
    }
  };
  await Promise.all(Array.from({ length: meta.workers }, worker));
  summarize();
};
mkdirSync(dir, { recursive: true });
const task = process.argv[3];
if (!task) await run();
else if (task === "verify") summarize();
else {
  const job = jobs.find((j) => j.id === task);
  assert(job);
  await collect(job);
  read(job);
}
