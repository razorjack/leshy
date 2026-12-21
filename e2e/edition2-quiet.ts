import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { digest } from "../scripts/climb/score.ts";
import { sources, verifyWeights } from "../scripts/climb/identity.ts";
import { adapters, hardware, type Adapter } from "../scripts/worker/plan.ts";
import { studyIdentity } from "../scripts/edition2/application.ts";
import { prepareQuiet, schedule } from "../scripts/edition2/quiet-plan.ts";
import type { ApplicationReport } from "../scripts/edition2/application-collect.ts";
import type { Model } from "./edition2-host.ts";

const folder = ".benchmark/s2/";
const { report, checksum }: { report: ApplicationReport; checksum: string } = JSON.parse(
  readFileSync(folder + "application.json", "utf8"),
);
assert.equal(digest(report), checksum);
assert.deepEqual(report.host, hardware());
assert.deepEqual(report.identity, studyIdentity());
const { native, reference, panel, edits } = prepareQuiet();
const assets = async (model: Model) => {
  const { desktop, demo } = await import("./edition2-host.ts");
  return sources(model === "demo" ? [demo] : [desktop + "/dist", desktop + "/electron/out"]);
};
const suites = panel
  .filter((p) => ["plain", "early", "late"].includes(p.view))
  .map(({ view, rows }) => ({
    name: String(view),
    requests: rows.map(({ input }) => ({ input, forget: true })),
  }));
suites.push({
  name: "edits",
  requests: edits.map(({ input, format }) => ({ input, forget: format === "original" })),
});
const runner = sources(["scripts/edition2/quiet-plan.ts", "e2e/edition2-quiet.ts"]);
const job = schedule.find((item) => item.id === process.argv[2]);
if (process.argv[2] === "--plan") {
  for (const track of report.tracks) assert.equal(await assets(track.model), track.build);
  assert.equal(new Set(schedule.map((j) => j.id)).size, schedule.length);
  console.log(
    "Prepared",
    runner,
    checksum,
    native.length,
    suites.map((s) => s.requests.length),
  );
  console.log(schedule.map((j) => j.id).join(" "));
  process.exit(0);
}
assert(job && process.env.LESHY_LOAD === "quiet" && process.env.LESHY_QUIET_CONFIRMED === "yes");
assert(process.execArgv.includes("./scripts/record-timing.ts"));
const run = process.env.LESHY_RUN;
assert(run && /^[a-z0-9_-]+$/.test(run) && run.endsWith("-" + job.id));
const output = folder + "quiet/" + run + ".json";
assert(!existsSync(output));
mkdirSync(folder + "quiet", { recursive: true });

const ticks = () =>
  cpus().reduce(
    ({ idle, total }, { times: t }) => ({
      idle: idle + t.idle,
      total: total + t.user + t.nice + t.sys + t.irq + t.idle,
    }),
    { idle: 0, total: 0 },
  );
const idle = async () => {
  const start = ticks();
  await delay(15000);
  const end = ticks();
  const fraction = (end.idle - start.idle) / (end.total - start.total);
  assert(fraction >= 0.95, "Busy baseline. Defer this pass.");
  return fraction;
};

// Read only descendants of this process. Chromium may have multiple renderers.
const renderers = (pid: number): number[] => {
  const entries: number[] = [];
  try {
    const path = "/proc/" + pid + "/";
    if (
      readFileSync(path + "cmdline", "utf8")
        .split("\0")
        .includes("--type=renderer")
    ) {
      const match = /^VmHWM:\s+(\d+) kB$/m.exec(readFileSync(path + "status", "utf8"));
      if (match) entries.push(Number(match[1]));
    }
    const children = new Set<number>();
    for (const thread of readdirSync(path + "task")) {
      const file = path + "task/" + thread + "/children";
      if (existsSync(file))
        for (const child of readFileSync(file, "utf8").trim().split(/\s+/))
          if (child) children.add(Number(child));
    }
    for (const child of children) entries.push(...renderers(child));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return entries;
};

const measureApp = async (model: Model, suite: string) => {
  const { withHost } = await import("./edition2-host.ts");
  const { scan } = await import("./edition2-scan.ts");
  const track = report.tracks.find((track) => track.model === model)!;
  assert.equal(await assets(model), track.build);
  const { requests } = suites.find((s) => s.name === suite)!;
  const expected =
    suite === "edits" ? track.edits.cached : track.panel.find((p) => p.view === suite)!.outputs;
  const baseline = await idle();
  return withHost(model, false, async (app) => {
    assert.equal(app.version, track.panel[0]!.version);
    if (model === "demo") await app.page.locator(".fake").first().waitFor({ timeout: 90000 });
    const start = Date.now();
    const { timing, results, environment } = await scan(app, requests, true);
    const end = Date.now();
    const highWaterKiB = renderers(process.pid);
    assert.deepEqual(environment, track.panel[0]!.environment);
    assert(timing && timing.durations.length === requests.length);
    assert.equal(digest(results), expected);
    return {
      baseline,
      start,
      end,
      environment,
      version: app.version,
      corpus: digest(requests),
      outputs: expected,
      highWaterKiB,
      ...timing,
    };
  });
};

const measureNative = async (model: Adapter) => {
  assert(adapters.includes(model));
  await verifyWeights(model);
  const { load } = await import("../scripts/benchmark/v1/inference.ts");
  const { scrub } = await import("../src/core/engine.ts");
  const { resolveConfig } = await import("../src/core/config.ts");
  const config = resolveConfig();
  const floors = readFileSync("docs/evaluation/v1/runtime.csv", "utf8").split("\n");
  const floor = Number(floors.find((line) => line.startsWith(model + ","))?.split(",")[1]);
  assert(Number.isFinite(floor));
  const baseline = await idle();
  const start = Date.now();
  const beforeLoadKiB = process.resourceUsage().maxRSS;
  const before = performance.now();
  const infer = await load(model, 2);
  const loadMs = performance.now() - before;
  const run = async (input: string) => {
    const spans = (await infer(input)).filter((s) => s.score >= floor);
    return scrub(input, { config, semantic: async () => spans });
  };
  for (const { input } of native.slice(0, 8)) await run(input);
  const measured = Date.now();
  const durations = [],
    hashes = [];
  for (const { input } of native) {
    const t = performance.now();
    const result = await run(input);
    durations.push(performance.now() - t);
    hashes.push(digest(result.output));
  }
  const end = Date.now();
  assert.deepEqual(hashes, reference.find((r) => r.model === model)!.hashes);
  return {
    baseline,
    start,
    measured,
    end,
    loadMs,
    beforeLoadKiB,
    floor,
    warmupCount: 8,
    corpus: digest(native),
    outputs: digest(hashes),
    highWaterKiB: process.resourceUsage().maxRSS,
    durations,
  };
};
const result =
  job.suite === "native"
    ? await measureNative(job.model as Adapter)
    : await measureApp(job.model as Model, job.suite);
writeFileSync(output, JSON.stringify({ job, run, runner, checksum, result }) + "\n", {
  flag: "wx",
});
