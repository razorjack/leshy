import { strict as assert } from "node:assert";
import { execFile } from "node:child_process";
import { registerHooks } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { release } from "node:os";
import { promisify } from "node:util";
import { gunzipSync } from "node:zlib";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Example, Gold } from "../benchmark/corpus.ts";
import { record, report } from "../benchmark/score.ts";
import { load } from "../benchmark/v1/inference.ts";
import { sources, verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { hardware, sourceHash, adapters, type Adapter } from "../worker/plan.ts";
import { sessions } from "./fixed.ts";

type Triple = [number, number, string];
type Archived = Example & {
  split: "fresh" | "original";
  models: Record<Adapter, Record<string, Triple[]>>;
};
const file = "docs/evaluation/v1/predictions.jsonl.gz";
const rows: Archived[] = gunzipSync(readFileSync(file))
  .toString()
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const old = ".benchmark/edition1";
const name = process.argv[2];
if (!name || !/^[a-z0-9_-]+$/.test(name)) throw Error("Set a run name");
const dir = ".benchmark/edition2/" + name;
const identity = {
  host: hardware(),
  kernel: release(),
  old: sources([old]),
  source: sourceHash(),
  harness: sources(["scripts/edition2/bridge.ts", "scripts/edition2/fixed.ts"]),
  archive: digest(rows),
  load: process.env.LESHY_LOAD,
  threads: 2,
  workers: 6,
};
assert.equal(identity.old, "280f0def395100adec9739f2a41d10a15261fcd6d174fceebcab18716fef9774");
assert.equal(identity.archive, "6583c8b7dd4e934f1d8a8af6be951f598f6853db382dc57d309ab1450dab8f85");
assert.equal(rows.length, 2520);
const key = digest(identity);
const cutoffs = readFileSync("docs/evaluation/v1/runtime.csv", "utf8").trim().split("\n");
const blockSize = 420;
const jobs = [...adapters]
  .reverse()
  .flatMap((model) => Array.from({ length: 6 }, (_, part) => ({ model, part })));
type Job = (typeof jobs)[number];
const path = ({ model, part }: Job) => dir + "/" + model + "-" + part + ".json";
const triples = (spans: Gold[]): Triple[] => spans.map((s) => [s.start, s.end, s.type]);
const ranges = (items: Triple[]) => items.map(([start, end, type]) => ({ start, end, type }));

const archivedEngine = async () => {
  const base = new URL("../../" + old + "/", import.meta.url).href;
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "onnxruntime-node" && context.parentURL?.startsWith(base))
        return { url: new URL("./fixed.ts", import.meta.url).href, shortCircuit: true };
      return next(specifier, context);
    },
  });
  const engine: typeof import("../../src/core/engine.ts") = await import(
    base + "src/core/engine.ts"
  );
  const config: typeof import("../../src/core/config.ts") = await import(
    base + "src/core/config.ts"
  );
  const adapter: typeof import("../benchmark/v1/inference.ts") = await import(
    base + "scripts/benchmark/v1/inference.ts"
  );
  hook.deregister();
  return { scrub: engine.scrub, resolveConfig: config.resolveConfig, load: adapter.load };
};
const pipeline = async (model: Adapter, api: Awaited<ReturnType<typeof archivedEngine>>) => {
  const infer = await api.load(model, 2);
  const config = api.resolveConfig();
  const floor = Number(cutoffs.find((line) => line.startsWith(model + ","))?.split(",")[1]);
  assert(Number.isFinite(floor));
  return async (row: Archived) => {
    const spans = (await infer(row.input)).filter((span) => {
      if (row.split === "fresh") return span.score >= floor;
      return !model.startsWith("gliner") || span.score >= (span.type === "address" ? 0.25 : 0.35);
    });
    const alone = triples(spans);
    const scores = digest(spans.map((s) => s.score));
    const result = await api.scrub(row.input, { config, semantic: async () => spans });
    const final = triples(
      result.replacements.map(({ sourceStart: start, sourceEnd: end, type }) => ({
        start,
        end,
        type,
      })),
    );
    return { alone, scores, final, text: digest(result.output) };
  };
};
const execute = async (job: Job) => {
  const { model, part } = job;
  await verifyWeights(model);
  const previous = await pipeline(model, await archivedEngine());
  assert.equal(sessions, model === "rules" ? 0 : 1);
  const current = await pipeline(model, { scrub, resolveConfig, load });
  const data = [];
  for (const row of rows.slice(part * blockSize, (part + 1) * blockSize))
    data.push({ id: row.id, before: await previous(row), after: await current(row) });
  writeFileSync(path(job), JSON.stringify({ data, checksum: digest([key, job, data]) }), {
    flag: "wx",
    mode: 0o600,
  });
};
type Prediction = Awaited<ReturnType<Awaited<ReturnType<typeof pipeline>>>>;
type Pair = { id: string; before: Prediction; after: Prediction };
const read = (job: Job): Pair[] => {
  const { data, checksum } = JSON.parse(readFileSync(path(job), "utf8"));
  assert.equal(checksum, digest([key, job, data]));
  assert.equal(data.length, blockSize);
  return data;
};

const summarize = (model: Adapter, pairs: Pair[], split: Archived["split"]) => {
  const archive = report(),
    before = report(),
    after = report(),
    alone = report();
  const changes = {
    archiveRanges: 0,
    modelRanges: 0,
    scores: 0,
    finalRanges: 0,
    text: 0,
    gained: 0,
    lost: 0,
    newMiss: 0,
    recovered: 0,
  };
  for (const [index, row] of rows.entries()) {
    if (row.split !== split) continue;
    const pair = pairs[index]!;
    assert.equal(row.id, pair.id);
    const previous = row.models[model][split === "fresh" ? "pipeline" : "legacy"]!;
    record(archive, row, ranges(previous));
    record(alone, row, ranges(pair.after.alone));
    const left = ranges(pair.before.final),
      right = ranges(pair.after.final);
    record(before, row, left);
    record(after, row, right);
    changes.archiveRanges += Number(digest(previous) !== digest(pair.before.final));
    changes.modelRanges += Number(digest(pair.before.alone) !== digest(pair.after.alone));
    changes.scores += Number(pair.before.scores !== pair.after.scores);
    changes.finalRanges += Number(digest(pair.before.final) !== digest(pair.after.final));
    changes.text += Number(pair.before.text !== pair.after.text);
    const hit = (spans: Gold[], i: number) => spans.some((s) => s.start <= i && i < s.end);
    for (const target of row.gold) {
      let had = false,
        has = false;
      for (let i = target.start; i < target.end; i++) {
        const a = hit(left, i),
          b = hit(right, i);
        had ||= a;
        has ||= b;
        changes.gained += Number(!a && b);
        changes.lost += Number(a && !b);
      }
      changes.newMiss += Number(had && !has);
      changes.recovered += Number(!had && has);
    }
  }
  return {
    model,
    split,
    archive: archive.overall,
    before: before.overall,
    after: after.overall,
    alone: alone.overall,
    changes,
  };
};

const run = async () => {
  assert(identity.host.available >= 12 && identity.host.ram >= 32 * 1024 ** 3);
  mkdirSync(dir, { recursive: true });
  const pending = jobs
    .filter((job) => {
      if (!existsSync(path(job))) return true;
      read(job);
      return false;
    })
    .sort((a, b) => a.part - b.part);
  const worker = async () => {
    for (let job = pending.shift(); job; job = pending.shift()) {
      const { model, part } = job;
      await promisify(execFile)(
        process.execPath,
        ["--import", "./scripts/record-timing.ts", process.argv[1]!, name!, model, String(part)],
        { env: { ...process.env, LESHY_RUN: name + "-" + model + "-" + part } },
      );
      console.log(model, part);
    }
  };
  await Promise.all(Array.from({ length: identity.workers }, worker));
  const results = adapters.flatMap((model) => {
    const pairs = jobs.filter((job) => job.model === model).flatMap(read);
    return [summarize(model, pairs, "fresh"), summarize(model, pairs, "original")];
  });
  writeFileSync(
    dir + "/report.json",
    JSON.stringify({ identity, results, checksum: digest(results) }, null, 2) + "\n",
    { flag: "wx" },
  );
};

if (process.argv[3]) {
  const job = jobs.find((j) => j.model === process.argv[3] && j.part === Number(process.argv[4]));
  if (!job) throw Error("Unknown job");
  mkdirSync(dir, { recursive: true });
  await execute(job);
  read(job);
} else await run();
