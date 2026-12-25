import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { json } from "../revision/tables.ts";
import { analyze } from "./bigrams.ts";
import { outsider, outsiderBatch } from "./outsiders.ts";
import { families, panel, requestKey, salts, trials, type Layout, type Trial } from "./panel.ts";
import { load } from "./roster.ts";

const retrieve = (dir: string, salt: string) => {
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/outsiders-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    results: ScrubResult[];
    version: string;
  };
  const batch = outsiderBatch(salt);
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(batch));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(batch.length, results.length);
  const added = new Map(
    batch.map((row, i) => {
      const result = results[i]!;
      verifyEdits(row.input, result);
      return [row.input, result] as const;
    }),
  );
  assert.equal(added.size, 147);
  const original = new Map<string, ScrubResult>();
  const controls = [];
  for (const family of families) {
    const { index } = load(dir, family, salt);
    const sample = trials(panel(family)[0]!)[0]!.c;
    const previous = index.get(requestKey(sample, salt))!;
    assert(previous);
    assert.deepEqual(added.get(sample.input), previous);
    controls.push({ family, digest: digest(previous) });
    for (const [key, result] of index) original.set(key, result);
  }
  return {
    actions: (t: Trial) => original.get(requestKey(t.b, salt))!,
    reply: (t: Trial) => original.get(requestKey(t.c, salt))!,
    decoy: (input: string) => added.get(input)!,
    receipt: { salt, ...receipt, count: batch.length, controls },
  };
};

type Worker = ReturnType<typeof retrieve>;
const block = (worker: Worker, layout: Layout, first: Trial, second: Trial) => {
  assert.equal(first.reply, 0);
  assert.equal(second.reply, 1);
  assert.equal(first.b.input, second.b.input);
  const action = worker.actions(first);
  const short = first.format === "surname";
  const other = outsider(layout, short);
  const answers = [
    analyze(first.b, first.c, action, worker.reply(first), short),
    analyze(first.b, second.c, action, worker.reply(second), short),
    analyze(first.b, other, action, worker.decoy(other.input), short),
  ];
  const fields = answers[0]!.coverage.slice(0, 2) + answers.map((a) => a.coverage[2]).join("");
  const choice = (i: number | undefined) => {
    if (i === undefined) return "?";
    return i < 0 ? "-" : String(i);
  };
  return [
    fields,
    answers.map((a) => choice(a.baseline)).join(""),
    answers.map((a) => choice(a.search.all)).join(""),
    answers.map((a) => choice(a.search.distinct)).join(""),
    answers.map((a) => choice(a.control?.all)).join(""),
    answers.map((a) => choice(a.control?.distinct)).join(""),
  ];
};

const [desktop, demo, out] = process.argv.slice(2);
assert(desktop && demo && out);
const lines = [
  "layout,style,salt,order,fail,desktop,desktopTemplate,desktopSearch,desktopDistinct,desktopContext,desktopBlank,demo,demoTemplate,demoSearch,demoDistinct,demoContext,demoBlank",
];
const receipts = [],
  examples = [];
for (const [i, salt] of salts.entries()) {
  const left = retrieve(desktop, salt),
    right = retrieve(demo, salt);
  receipts.push({ desktop: left.receipt, demo: right.receipt });
  for (const layout of families.flatMap(panel)) {
    for (const style of ["full", "surname"]) {
      const cases = trials(layout).filter((t) => t.format === style);
      for (let j = 0; j < cases.length; j += 2) {
        const first = cases[j]!,
          second = cases[j + 1]!;
        lines.push(
          [
            layout.id,
            style,
            i,
            first.order,
            first.fail,
            ...block(left, layout, first, second),
            ...block(right, layout, first, second),
          ].join(","),
        );
      }
      if (!i) {
        const { input } = outsider(layout, style === "surname");
        const release = (worker: Worker) => {
          const { output, replacements } = worker.decoy(input);
          return {
            output,
            edits: replacements.map((e) => [e.sourceStart, e.sourceEnd, e.start, e.end]),
          };
        };
        examples.push({
          layout: layout.id,
          style,
          input,
          desktop: release(left),
          demo: release(right),
        });
      }
    }
  }
}
json(out, "outsider-batches", receipts);
json(out, "outsider-replies", examples);
writeFileSync(out + "/outsiders.csv", lines.join("\n") + "\n", { flag: "wx" });
