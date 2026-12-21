/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { digest } from "../climb/score.ts";
import { extensionCases } from "./extension-cases.ts";

interface Cell {
  id: string;
  recognized: number;
  nonLatin: number;
  expanded: number;
  repaired: number;
  partial: number;
  damaged: number;
  newEdit: number;
  newRepeat: number;
}
interface Check {
  i: number;
  changed: boolean;
  original: string;
  candidate: string;
}
interface Pass {
  mode: "original" | "candidate";
  conditions: { isolated: boolean; cores: number };
  summary: { suite: string; unique: number; changed: number; undo: number; mismatches: number }[];
  outputs: string;
  mismatches: number[];
}
const [directory, workerFile, ...authors] = process.argv.slice(2);
assert(directory && workerFile && authors.length);
const load = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const worker = load(workerFile) as { version: string; passes: Pass[] };
const expected = { original: [] as string[], candidate: [] as string[] };
const panels = authors.map((author) => {
  const check = load(join(directory, author + ".check.json")) as {
    corpus: string;
    outputs: string;
    subset: Check[];
  };
  const historical = author.startsWith("old-");
  const rows = historical ? undefined : extensionCases(author);
  if (rows) assert.equal(check.corpus, digest(rows));
  for (const [j, item] of check.subset.entries()) {
    for (const key of ["original", "candidate"] as const) {
      expected[key].push(item[key]);
      if (rows?.[item.i]?.format === "edit") {
        const previous = check.subset[j - 1]!;
        assert.equal(previous.i, item.i - 1);
        expected[key].push(previous[key]);
      }
    }
  }
  const base = { author, corpus: check.corpus, pairedOutputs: check.outputs };
  if (historical) return base;
  const cells = load(join(directory, author + ".cells.json")) as {
    both: number;
    changed: number;
    breakdown: Cell[];
  };
  const strata = (group: Cell[]) => ({
    names: new Set(group.map((c) => c.id.split(",")[1])).size,
    cells: group.length,
    changed: group.filter((c) => c.expanded).length,
    repaired: group.filter((c) => c.repaired).length,
    harmed: group.filter((c) => c.damaged).length,
    partialMentions: group.reduce((n, c) => n + c.partial, 0),
    repairedMentions: group.reduce((n, c) => n + c.repaired, 0),
  });
  return {
    ...base,
    both: cells.both,
    all: strata(cells.breakdown),
    recognized: strata(cells.breakdown.filter((c) => c.recognized)),
    other: strata(cells.breakdown.filter((c) => !c.recognized)),
    nonLatin: strata(cells.breakdown.filter((c) => c.nonLatin)),
  };
});
assert.deepEqual(
  worker.passes.map((p) => p.mode),
  ["original", "candidate"],
);
const passes = worker.passes.map((p) => {
  assert.deepEqual(
    p.summary.map((r) => r.suite),
    authors,
  );
  const reference = digest(expected[p.mode]);
  assert.equal(reference === p.outputs, !p.mismatches.length);
  return {
    mode: p.mode,
    isolated: p.conditions.isolated,
    cores: p.conditions.cores,
    summary: p.summary,
    reference,
    outputs: p.outputs,
  };
});
console.log(JSON.stringify({ version: worker.version, panels, passes }, null, 2));
