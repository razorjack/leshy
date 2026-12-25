import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { ScrubResult } from "../src/core/types.ts";
import { digest } from "../scripts/climb/score.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { json } from "../scripts/studies/revision/tables.ts";
import type { Host } from "./edition2-host.ts";
import { scan, type Request } from "./edition2-scan.ts";

interface Group {
  name: string;
  rows: Request[];
  results: ScrubResult[];
}
interface Target {
  group: Group;
  index: number;
}
interface Job {
  request: Request;
  targets: Target[];
}
const arrange = (groups: Group[]) => {
  const byInput = new Map<string, Map<string, Job>>();
  for (const group of groups)
    for (const [index, row] of group.rows.entries()) {
      let jobs = byInput.get(row.input);
      if (!jobs) {
        jobs = new Map();
        byInput.set(row.input, jobs);
      }
      const key = JSON.stringify(row.overrides);
      let job = jobs.get(key);
      if (!job) {
        job = { request: { ...row, forget: jobs.size === 0 }, targets: [] };
        jobs.set(key, job);
      }
      job.targets.push({ group, index });
    }
  return [...byInput.values()].map((jobs) => [...jobs.values()]);
};

type Checkpoint = Pick<Awaited<ReturnType<typeof scan>>, "results" | "environment"> & {
  inputs: string;
  outputs: string;
};
const checkpoint = async (host: Host, dir: string, name: string, jobs: Job[]) => {
  const batch = jobs.map((j) => j.request);
  const inputs = digest(batch);
  let data: Checkpoint;
  const path = dir + "/" + name + ".json";
  if (existsSync(path)) {
    data = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(data.inputs, inputs);
    assert.equal(data.outputs, digest(data.results));
  } else {
    const { results, environment } = await scan(host, batch);
    data = { inputs, results, environment, outputs: digest(results) };
    json(dir, name, data, true);
  }
  assert.equal(data.results.length, jobs.length);
  for (const [i, job] of jobs.entries()) {
    const result = data.results[i]!;
    verifyEdits(job.request.input, result);
    for (const { group, index } of job.targets) group.results[index] = result;
  }
  const { results, ...receipt } = data;
  return { ...receipt, count: results.length };
};

// Keep the worker's normal cache only between overrides on the same document.
// Preserve both the physical request order and the original per-salt scoring order.
export const grouped = async (host: Host, dir: string, family: string, groups: Group[]) => {
  const byInput = arrange(groups);
  const chunks = [];
  for (let i = 0; i < byInput.length; i += 512) {
    const jobs = byInput.slice(i, i + 512).flat();
    const name = family + "-batch-" + i;
    const receipt = await checkpoint(host, dir, name, jobs);
    chunks.push(receipt);
    console.log(name, receipt.count, "of", byInput.length, "inputs");
  }
  const environment = chunks[0]!.environment;
  for (const chunk of chunks) assert.deepEqual(chunk.environment, environment);
  for (const { name, rows, results } of groups) {
    assert.equal(results.length, rows.length);
    assert.equal(Object.keys(results).length, rows.length);
    const data = {
      version: host.version,
      inputs: digest(rows),
      outputs: digest(results),
      environment,
      results,
    };
    const path = dir + "/" + name + ".json";
    if (existsSync(path)) assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), data);
    else json(dir, name, data, true);
  }
  const manifest = { uniqueInputs: byInput.length, chunks };
  const path = dir + "/" + family + "-batches.json";
  if (existsSync(path)) assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), manifest);
  else json(dir, family + "-batches", manifest);
};
