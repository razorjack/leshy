/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { digest } from "../climb/score.ts";
import { extensionCases } from "./extension-cases.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const groups =
  "dev broad challenge caption pair palette tails locations independent sealed names-incidents names-clients reset repeat".split(
    " ",
  );
const load = (file: string) => readFileSync(join(dir, file), "utf8").trim().split("\n");
const save = (name: string, text: string) =>
  writeFileSync(join(out, name), text + "\n", { flag: "wx" });
const combine = (files: string[]) => {
  let header = "";
  const rows: string[] = [];
  for (const file of files) {
    if (file.startsWith("display/sealed-") && !existsSync(join(dir, file))) continue;
    const [first, ...rest] = load(file);
    assert(first);
    if (!header) header = first;
    assert.equal(first, header);
    rows.push(...rest);
  }
  return [header, ...rows].join("\n");
};
for (const name of ["trace", "score"])
  save(name + ".csv", combine(groups.map((g) => "display/" + g + "-" + name + ".csv")));
save(
  "stages.csv",
  combine(["clients", "incidents", "reset"].map((g) => "final/" + g + "-stages.csv")),
);
save("edits.csv", load("display/edits.csv").join("\n"));
const hashes = ["suite,policy,salt,documents,controls,orderedChanges"];
for (const group of groups) {
  const file = "display/" + group + "-changes.csv";
  if (group === "sealed" && !existsSync(join(dir, file))) continue;
  const keys = new Map<string, string[]>();
  for (const line of load(file).slice(1)) {
    const [suite, , policy, salt] = line.split(",");
    const key = [suite, policy, salt].join(",");
    const changes = keys.get(key) ?? [];
    changes.push(line);
    keys.set(key, changes);
  }
  for (const [key, changes] of keys)
    hashes.push(
      [
        key,
        changes.length,
        changes.filter((l) => l.split(",")[11] === "1").length,
        digest(changes),
      ].join(","),
    );
}
save("digests.csv", hashes.join("\n"));

interface Check {
  i: number;
  original: string;
  candidate: string;
  changed: boolean;
}
interface Pass {
  mode: "original" | "candidate";
  outputs: string;
  mismatches: number[];
  summary: { suite: string; unique: number; undo: number; changed: number; mismatches: number }[];
}
if (existsSync(join(dir, "worker.json"))) {
  const worker = JSON.parse(load("worker.json").join("")) as { version: string; passes: Pass[] };
  assert.deepEqual(
    worker.passes.map((p) => p.mode),
    ["original", "candidate"],
  );
  const passes = worker.passes.map(({ mode, outputs, mismatches, summary }) => {
    const ordered: string[] = [];
    assert.deepEqual(
      summary.map((s) => s.suite),
      ["incidents", "clients"],
    );
    for (const s of summary) {
      const rows = extensionCases(s.suite);
      const { subset, corpus } = JSON.parse(load(s.suite + ".check.json").join("")) as {
        subset: Check[];
        corpus: string;
      };
      assert.equal(digest(rows), corpus);
      assert.equal(subset.length, s.unique);
      assert.equal(subset.filter((r) => r.changed).length, s.changed);
      const start = ordered.length;
      for (const [j, item] of subset.entries()) {
        ordered.push(item[mode]);
        if (rows[item.i]!.format === "edit") {
          const block = subset[j - 1]!;
          assert.equal(block.i, item.i - 1);
          ordered.push(block[mode]);
        }
      }
      assert.equal(ordered.length - start, s.unique + s.undo);
    }
    const reference = digest(ordered);
    assert.equal(outputs === reference, !mismatches.length);
    return { mode, outputs, reference, summary };
  });
  save("worker.json", JSON.stringify({ version: worker.version, passes }, null, 2));
}
