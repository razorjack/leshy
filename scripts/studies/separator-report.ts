/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { digest } from "../climb/score.ts";
import { separatorCases } from "./separator-cases.ts";

const directory = process.argv[2];
assert(directory);
const load = (file: string) => JSON.parse(readFileSync(join(directory, file + ".json"), "utf8"));
interface Entry {
  i: number;
  original: string;
  candidate: string;
  changed: boolean;
  overrides?: { keep?: string[]; redact?: string[] };
}
interface Summary {
  suite: string;
  unique: number;
  changed: number;
  corrections: number;
  undo: number;
  mismatches: number;
}
interface Pass {
  mode: "original" | "candidate";
  outputs: string;
  summary: Summary[];
  mismatches: number[];
}
const worker = load("worker") as { version: string; passes: Pass[] };
const expected: Entry[] = [];
const summaries: Summary[] = [];
const panels = ["infra", "product"].map((author) => {
  const suite = "separator-" + author;
  const rows = separatorCases(author);
  const { subset, corpus, pairedOutputs, mappings } = load(suite + ".check") as {
    subset: Entry[];
    corpus: string;
    pairedOutputs: string;
    mappings: { highlights: number; multiple: number }[];
  };
  assert.equal(digest(rows), corpus);
  const indices = new Set<number>();
  const counts = { suite, unique: 0, changed: 0, corrections: 0, undo: 0, mismatches: 0 };
  for (const [j, item] of subset.entries()) {
    expected.push(item);
    if (item.overrides) {
      assert(indices.has(item.i));
      counts.corrections++;
      continue;
    }
    assert(!indices.has(item.i));
    indices.add(item.i);
    if (item.changed) counts.changed++;
    if (rows[item.i]!.format === "edit") {
      const previous = subset[j - 1]!;
      assert(previous.i === item.i - 1 && !previous.overrides);
      expected.push(previous);
      counts.undo++;
    }
  }
  counts.unique = indices.size;
  summaries.push(counts);
  return { suite, corpus, pairedOutputs, mappings };
});
assert.deepEqual(
  worker.passes.map((p) => p.mode),
  ["original", "candidate"],
);
const passes = worker.passes.map(({ mode, outputs, summary, mismatches }) => {
  const reference = digest(expected.map((item) => item[mode]));
  assert.equal(reference === outputs, !mismatches.length);
  for (const [index, s] of summary.entries()) {
    assert.deepEqual({ ...s, mismatches: 0 }, summaries[index]);
  }
  assert.equal(summary.length, panels.length);
  return { mode, outputs, reference, summary };
});
console.log(
  JSON.stringify({ version: worker.version, requests: expected.length, panels, passes }, null, 2),
);
