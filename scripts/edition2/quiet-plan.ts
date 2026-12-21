import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adapters } from "../worker/plan.ts";
import { inputs } from "./application.ts";
import { complete, type Pair } from "./panel/score.ts";

const applications = ["gliner", "nym", "demo"] as const;
const order = [
  ...adapters.map((model) => ({ model, suite: "native" })),
  ...["plain", "early", "late", "edits"].flatMap((suite) =>
    applications.map((model) => ({ model, suite })),
  ),
];
export const schedule = [order, [...order].reverse()].flatMap((jobs, i) =>
  jobs.map((job) => ({ ...job, id: [i === 0 ? "a" : "b", job.suite, job.model].join("-") })),
);

export const prepareQuiet = () => {
  const { panel, edits } = inputs();
  const checkpoints = adapters.map((model) => {
    const file = ".benchmark/edition2/independent/" + model + "-0.json";
    const pairs = JSON.parse(readFileSync(file, "utf8")).result.plain as Pair[];
    assert.equal(pairs.length, 96);
    return { model, pairs };
  });
  const common = checkpoints[0]!.pairs.map((_, i) =>
    checkpoints.every((t) => complete(t.pairs[i]!)),
  );
  assert.equal(common.filter(Boolean).length, 94);
  const native = panel[0]!.rows.filter((_, i) => common[Math.floor(i / 2)]);
  const reference = checkpoints.map(({ model, pairs }) => ({
    model,
    hashes: pairs
      .filter((_, i) => common[i])
      .flatMap((pair) => {
        assert(complete(pair));
        return [pair.positive.text, pair.clean.text];
      }),
  }));
  return { panel, edits, native, reference };
};
