/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { load, replay, summarize, documents } from "./style-order-score.ts";
import { save } from "./budget-replay.ts";
const [, out] = process.argv.slice(2);
assert(out);
const pairs = [
  ["AA", "AB"],
  ["BA", "BB"],
  ["A", "B"],
  ["AA", "BA"],
  ["AB", "BB"],
] as const;
const archive = readFileSync("docs/research/budgets/application.csv", "utf8")
  .trim()
  .split("\n")
  .map((line) => line.split(","));
const settings = [
  ["original", "default"],
  ["aligned", "default"],
  ["nym", "default"],
  ["aligned", "labels"],
] as const;
const table = [];
for (const [left, right] of pairs) {
  const a = load(left),
    b = load(right);
  const trailing = left[0] === right[0];
  for (const [track, policy] of settings) {
    const trials = [];
    const offsets = new Set<number>();
    let calls = 0;
    for (const [i, x] of a.entries()) {
      const y = b[i]!;
      const key = track === "nym" ? "nymIds" : "glinerIds";
      const before = x.data[key]!,
        after = y.data[key]!;
      assert.equal(before.length, after.length);
      for (const [k, ids] of before.entries()) {
        const next = after[k]!;
        assert.equal(ids.length, next.length);
        const diff = ids.flatMap((id, j) => (id === next[j] ? [] : [ids.length - j]));
        assert(diff.length);
        if (trailing) assert.deepEqual(diff, track === "nym" ? [10, 9, 8, 7] : [9, 6]);
        for (const index of diff) offsets.add(index);
        calls++;
      }
      const trial = await replay(x, y, track, policy);
      assert(trial.equal);
      trials.push(trial);
    }
    if (left === "A") {
      const ref = archive.find((r) => r[0] === track && r[1] === policy && r[2] === "block")!;
      assert.equal(digest(trials.map((t) => t.a.raw)), ref.at(-1));
    }
    table.push({
      left,
      right,
      track,
      policy,
      calls,
      changedIdsFromEnd: [...offsets].sort((a, b) => a - b).join("/"),
      ...summarize(trials, "all"),
      ...documents(trials),
    });
  }
}
save(out, "blocks", table);
