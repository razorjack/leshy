import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { examples } from "../scripts/worker/work.ts";
import { adapters } from "../scripts/worker/plan.ts";

interface Score {
  id: string;
  ranges: string;
  scores: string;
  outputs: string;
  pipeline: { full: number; partial: number; missed: number };
}
const load = (name: string) =>
  JSON.parse(readFileSync("docs/research/worker-pilot/" + name + ".json", "utf8"));
const read = (name: string) => {
  const report = load(name);
  expect(report.qualityHash).toBe(digest(report.quality));
  expect(report.meta.corpus).toBe(digest(examples(report.meta.suite)));
  expect(report.progress.reused).toBe(0);
  return report;
};
it("uses identical cases and code and compares raw proposal ranges to the archived edition", () => {
  const mac = read("arm64-screen"),
    linux = read("x64-screen"),
    wider = read("x64-screen-4x4");
  for (const host of [mac, linux, wider]) {
    expect(host.meta.source).toBe(mac.meta.source);
    expect(host.meta.weights).toBe(mac.meta.weights);
    expect(host.quality.map((m: Score) => m.id)).toEqual(adapters);
  }
  for (const host of [mac, linux]) expect([host.meta.workers, host.meta.threads]).toEqual([2, 2]);
  const archived = gunzipSync(readFileSync("docs/evaluation/v1/predictions.jsonl.gz"))
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
    .filter((row) => row.split === "fresh" && row.id.split("-")[1] === "0");
  expect(archived.map(({ split: _split, models: _models, ...record }) => record)).toEqual(
    examples("screen"),
  );
  const changed: string[] = [];
  for (const [index, id] of adapters.entries()) {
    const a = mac.quality[index] as Score,
      b = linux.quality[index] as Score,
      c = wider.quality[index] as Score;
    expect(a.ranges).toBe(digest(archived.map((r) => digest(r.models[id].alone))));
    if (a.ranges !== b.ranges) changed.push(id);
    expect(a.outputs === b.outputs).toBe(a.ranges === b.ranges);
    expect(a.scores === b.scores).toBe(id === "rules");
    expect(b.outputs).toBe(c.outputs);
    expect(b.ranges).toBe(c.ranges);
    expect(b.scores === c.scores).toBe(id !== "privacy");
    if (id === "gliner-multi-pii") {
      expect(a.pipeline).toMatchObject({ full: 68, partial: 1, missed: 12 });
      expect(b.pipeline).toMatchObject({ full: 47, partial: 6, missed: 28 });
    }
  }
  expect(changed).toEqual(["gliner-x-small", "baltic", "gliner-multi-pii", "multilang"]);
});

it("separates within-host repeatability from cross-host output parity", () => {
  const a = read("arm64-pilot"),
    b = read("x64-pilot");
  expect(a.meta.source).toBe(b.meta.source);
  expect(a.meta.weights).toBe(b.meta.weights);
  expect(a.quality.models[0].output).not.toBe(b.quality.models[0].output);
  expect(a.quality.models[1]).toEqual(b.quality.models[1]);
  const runs = load("scaling");
  expect(runs).toHaveLength(4);
  for (const row of runs) {
    expect(row).toMatchObject({ jobs: 30, reused: 0, qualityHash: b.qualityHash });
    expect(row.workers * row.threads).toBeLessThanOrEqual(b.meta.host.available);
  }
});

it("accounts for both partitions of the worker preparation without reading a holdout", () => {
  const { local, remote } = load("preparation");
  expect(local.meta.source).toBe(remote.meta.source);
  expect(local.meta.corpus).toBe(remote.meta.corpus);
  expect(local.meta.weights).toBe(remote.meta.weights);
  for (const host of [local, remote]) {
    expect(host.progress).toMatchObject({ jobs: 94, reused: 0 });
    expect(host.tracks).toHaveLength(4);
    for (const [, , , dev, validation] of host.tracks) {
      expect(dev).toMatchObject({ documents: 6496, errors: 0 });
      expect(validation).toMatchObject({ documents: 2505, errors: 0 });
    }
  }
  for (const [index, track] of local.tracks.entries()) {
    const other = remote.tracks[index];
    expect(other[0]).toBe(track[0]);
    for (const partition of [1, 2])
      expect(track[partition] === other[partition]).toBe(track[0] === "nym");
  }
});
