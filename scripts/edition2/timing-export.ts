import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { digest } from "../climb/score.ts";
import { inputs } from "./application.ts";
import type { ApplicationReport } from "./application-collect.ts";
import { readPanel } from "./panel/input.ts";
import { schedule } from "./quiet-plan.ts";
import {
  busyPercent,
  distribution,
  editGroups,
  paired,
  rendererPeak,
  type Conditions,
} from "./timing.ts";

interface Sample {
  job: (typeof schedule)[number];
  run: string;
  runner: string;
  checksum: string;
  conditions: Conditions;
  result: {
    baseline: number;
    start: number;
    end: number;
    corpus: string;
    outputs: string;
    durations: number[];
  } & (
    | {
        highWaterKiB: number;
        warmupCount: number;
        floor: number;
        beforeLoadKiB: number;
        loadMs: number;
        measured: number;
      }
    | {
        highWaterKiB: number[];
        warmup: number;
        environment: unknown;
        version: string;
      }
  );
}

const base = "docs/evaluation/v2/";
const archive = readFileSync(base + "timing.json.gz");
assert.equal(
  createHash("sha256").update(archive).digest("hex"),
  "21e28576b69c509941e10a9a87a374506bc376c2e0974c40cbddd39a51a459ef",
);
const records: Sample[] = JSON.parse(gunzipSync(archive).toString());
const { report, checksum }: { report: ApplicationReport; checksum: string } = JSON.parse(
  gunzipSync(readFileSync(base + "application.json.gz")).toString(),
);
assert.equal(digest(report), checksum);
assert.deepEqual(
  records.map((r) => r.job),
  schedule,
);
assert.equal(records.length, 48);
const { host } = report;
const header = records[0]!.conditions.header;
for (const [key, value] of Object.entries({
  condition: "quiet",
  cpu: host.cpu,
  logicalCpus: host.logical,
  parallelism: host.available,
  node: host.node,
  arch: host.arch,
  platform: host.os,
  ramBytes: host.ram,
  kernel: report.kernel,
}))
  assert.equal(header[key], value);

const { panel, edits } = inputs();
const { incidents } = readPanel();
// The privacy adapter could not round-trip one side of these two pairs.
const native = panel[0]!.rows.filter(
  (_, i) => !["b02", "c01"].includes(incidents[Math.floor(i / 2)]!.id),
);
assert.equal(native.length, 188);
const floors = readFileSync("docs/evaluation/v1/runtime.csv", "utf8").split("\n");
const nativeDigest = digest(native);

const verifyNative = ({ job: { model, suite }, result }: Sample) => {
  assert.equal(suite, "native");
  assert("loadMs" in result);
  assert.equal(
    result.floor,
    Number(floors.find((row) => row.startsWith(model + ","))?.split(",")[1]),
  );
  assert.equal(result.warmupCount, 8);
  assert(result.start <= result.measured && result.measured <= result.end);
  assert.equal(result.corpus, nativeDigest);
  assert.equal(result.durations.length, native.length);
  assert.equal(
    result.outputs,
    records.find((r) => r.job.id === "a-native-" + model)!.result.outputs,
  );
  assert(result.highWaterKiB >= result.beforeLoadKiB && result.beforeLoadKiB > 0);
};

const verifyWorker = ({ job: { model, suite }, result }: Sample) => {
  assert("warmup" in result);
  const track = report.tracks.find((t) => t.model === model)!;
  const reference = track.panel.find((p) => p.view === suite);
  const requests =
    suite === "edits"
      ? edits.map(({ input, format }) => ({ input, forget: format === "original" }))
      : panel.find((p) => p.view === suite)!.rows.map(({ input }) => ({ input, forget: true }));
  assert.equal(result.corpus, digest(requests));
  assert.equal(result.durations.length, requests.length);
  assert.equal(result.outputs, suite === "edits" ? track.edits.cached : reference!.outputs);
  assert.equal(result.version, track.panel[0]!.version);
  assert.deepEqual(result.environment, track.panel[0]!.environment);
};

const fixed = (value: number) => {
  assert(Number.isFinite(value));
  return value.toFixed(3);
};
const stats = (values: number[]) => {
  const { n, median, p95, p99 } = distribution(values);
  return [n, fixed(median), fixed(p95), fixed(p99)];
};
const columns = "n,medianMs,p95Ms,p99Ms";
const tables = {
  native: ["pass,model," + columns + ",loadMs,beforeLoadKiB,peakKiB"],
  workers: ["pass,model,suite," + columns + ",warmupMs,rendererPeakKiB"],
  edits: ["pass,model,stage," + columns],
  pairs: ["pass,suite,stage,n,glinerFaster,nymFaster,ties,medianGlinerMinusNymMs"],
  conditions: ["run,idlePercent,busyPercent,samples,peakLoad1,minFreeBytes,startUTC,endUTC"],
};
const groups = (suite: string, values: number[]) => [
  { name: "all", values },
  ...(suite === "edits" ? editGroups(values) : []),
];
const compare = (pass: string, suite: string, values: number[]) => {
  const other = records.find((r) => r.job.id === [pass, suite, "nym"].join("-"))!;
  const nym = groups(suite, other.result.durations);
  for (const [i, group] of groups(suite, values).entries()) {
    const p = paired(group.values, nym[i]!.values);
    tables.pairs.push(
      [
        pass,
        suite,
        group.name,
        group.values.length,
        p.glinerFaster,
        p.nymFaster,
        p.ties,
        fixed(p.medianDelta),
      ].join(","),
    );
  }
};

for (const [index, record] of records.entries()) {
  const {
    job: { id, model, suite },
    run,
    runner,
    result,
    conditions,
  } = record;
  assert.equal(runner, "2e10b93885ed4189cab5eef219c4f4fee6d79d2332e2d452a82258b35a3baed0");
  assert.equal(record.checksum, checksum);
  assert.equal(run, (index < 44 ? "e2-quiet-01-" : "e2-quiet-02-") + id);
  assert.deepEqual(conditions.header, header);
  assert.match(conditions.sha256, /^[a-f0-9]{64}$/);
  if (index) assert(records[index - 1]!.conditions.last <= conditions.first);
  const { baseline, start, end, durations } = result;
  assert(baseline >= 0.95 && baseline <= 1);
  const busy = busyPercent(conditions, start, end);
  tables.conditions.push(
    [
      run,
      fixed(100 * baseline),
      fixed(busy),
      conditions.samples,
      conditions.peakLoad1,
      conditions.minFree,
      new Date(start).toISOString(),
      new Date(end).toISOString(),
    ].join(","),
  );
  const pass = id[0]!;
  if ("loadMs" in result) {
    verifyNative(record);
    tables.native.push(
      [
        pass,
        model,
        ...stats(durations),
        fixed(result.loadMs),
        result.beforeLoadKiB,
        result.highWaterKiB,
      ].join(","),
    );
    continue;
  }
  verifyWorker(record);
  tables.workers.push(
    [
      pass,
      model,
      suite,
      ...stats(durations),
      fixed(result.warmup),
      rendererPeak(result.highWaterKiB),
    ].join(","),
  );
  if (suite === "edits") {
    for (const group of editGroups(durations))
      tables.edits.push([pass, model, group.name, ...stats(group.values)].join(","));
  }
  if (model === "gliner") compare(pass, suite, durations);
}
for (const [name, rows] of Object.entries(tables)) {
  const file = base + "timing-" + name + ".csv";
  const csv = rows.join("\n") + "\n";
  if (process.argv.includes("--write")) writeFileSync(file, csv);
  else assert.equal(readFileSync(file, "utf8"), csv);
}
console.log(
  "Verified",
  records.length,
  "jobs and",
  records.reduce((n, r) => n + r.result.durations.length, 0),
  "timed requests",
);
