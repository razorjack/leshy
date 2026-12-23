import assert from "node:assert/strict";
import { scrub } from "../../../src/core/engine.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import config from "../../../leshy.config.ts";
import { restore, type Prediction } from "../../climb/evaluate.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { digest } from "../../climb/score.ts";
import { save } from "../budget-replay.ts";
import { mask } from "../transfer/incidents.ts";
import { scenarios, settings } from "./fixtures.ts";
import { capture } from "./capture.ts";
import { table, json } from "./tables.ts";

const [dir, out, suite] = process.argv.slice(2);
assert(dir && out && suite);
const model = capture(dir + "/" + suite + ".json", suite);
const archived = table("crossed", "docs/research/style-order").filter(
  (r) => r.policy === "default",
);
const results = [],
  edges = [],
  single = [],
  samples = [];
const configValue = resolveConfig(config);
const reversals = (m: string[]) => {
  const [a, b, c, d] = m.map((s) => s.split("").map(Number));
  return a!.filter((v, i) => (b![i]! - v) * (d![i]! - c![i]!) < 0).length;
};
for (const [i, { id, row }] of scenarios(suite).entries()) {
  const { cells, singles } = settings(row);
  const texts = [...cells, ...singles.flat()];
  const marks = row.marks.filter((m) => m.role !== "tech" && !m.ambiguous);
  const run = async (input: string, p: Prediction[], literal = input) => {
    const result = await scrub(input, {
      config: configValue,
      semantic: async () => restore(literal, p),
    });
    verifyEdits(input, result);
    return marks.map((m) => mask(input, m, result));
  };
  for (const track of ["original", "aligned"] as const) {
    const proposals = model[i]!.map((pair) => pair[track]);
    const actual: string[][] = [];
    for (const [j, text] of texts.entries()) actual.push(await run(text, proposals[j]!));
    for (const [j, m] of marks.entries()) {
      const [base, technical, sensitive, both] = actual.map((a) => a[j]!);
      if (suite === "old") {
        const prior = archived.find(
          (r) => r.track === track && Number(r.i) === i && Number(r.j) === j,
        )!;
        assert.deepEqual(
          [base, technical, sensitive, both],
          [prior.base, prior.technical, prior.sensitive, prior.both],
        );
      }
      const reversed = reversals(actual.slice(0, 4).map((a) => a[j]!));
      results.push({
        track,
        id,
        j,
        role: m.role,
        base,
        technical,
        sensitive,
        both,
        reversed,
        hidden: +(base === both && (base !== technical || base !== sensitive)),
      });
      if (reversed)
        samples.push({ id, track, j, input: row.input, marks, proposals: proposals.slice(0, 4) });
      for (const [site] of singles.entries()) {
        const a = actual[4 + 2 * site]![j]!,
          b = actual[5 + 2 * site]![j]!;
        single.push({ track, id, j, site, a, b, reverse: reversals([base!, a, sensitive!, b]) });
      }
    }
    for (const [left, right] of [
      [0, 1],
      [2, 3],
      [0, 2],
      [1, 3],
    ] as const) {
      for (const [from, to] of [
        [left, right],
        [right, left],
      ] as const) {
        const p = proposals[from]!;
        const held = await run(texts[to]!, p);
        const sliced = p.some(
          (r) => texts[from]!.slice(r.start, r.end) !== texts[to]!.slice(r.start, r.end),
        );
        const frozen = sliced ? await run(texts[to]!, p, texts[from]!) : held;
        for (const [j, start] of actual[from]!.entries()) {
          const end = actual[to]![j]!;
          edges.push({
            track,
            id,
            j,
            from,
            to,
            start,
            end,
            held: held[j],
            frozen: frozen[j],
            sliced: +sliced,
            identical: +(digest(p) === digest(proposals[to])),
          });
        }
      }
    }
  }
  if ((i + 1) % 96 === 0) console.log(i + 1);
}
save(out, suite + "-masks", results);
save(out, suite + "-edges", edges);
if (single.length) save(out, suite + "-sites", single);
json(out, suite + "-reversals", samples);
