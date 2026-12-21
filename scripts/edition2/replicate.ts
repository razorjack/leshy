import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { record, report } from "../benchmark/score.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { digest } from "../climb/score.ts";
import { sources, verifyWeights } from "../climb/identity.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { close, graphs } from "./integer.ts";

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier === "onnxruntime-node" &&
      context.parentURL?.endsWith("/scripts/spike/gliner-node.ts")
    )
      return { url: new URL("./integer.ts", import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});
const { load } = await import("../benchmark/v1/inference.ts");
hook.deregister();
const id = "gliner-multi-pii";
await verifyWeights(id);
const config = resolveConfig();
const all = debugCorpus();
assert.equal(digest(all), "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244");
const rows = all.filter((_, index) => index % 200 >= 20);
assert.equal(rows.length, 540);
const measure = async () => {
  const infer = await load(id, 2);
  const alone = report(),
    pipeline = report(),
    documents = [];
  for (const row of rows) {
    const spans = (await infer(row.input)).filter((span) => span.score >= 0.15);
    record(alone, row, spans);
    const result = await scrub(row.input, { config, semantic: async () => spans });
    const ranges = result.replacements.map(({ sourceStart: start, sourceEnd: end, type }) => ({
      start,
      end,
      type,
    }));
    record(pipeline, row, ranges);
    const mask = new Uint8Array(row.input.length);
    for (const range of ranges) mask.fill(1, range.start, range.end);
    const targets = row.gold.map(({ start, end }) => mask.subarray(start, end));
    documents.push({
      targets,
      text: digest(result.output),
      scores: digest(spans.map((s) => s.score)),
      ranges: digest(ranges),
    });
  }
  await close();
  return {
    documents,
    summary: {
      alone: alone.overall,
      pipeline: pipeline.overall,
      scores: digest(documents.map((d) => d.scores)),
      ranges: digest(documents.map((d) => d.ranges)),
      text: digest(documents.map((d) => d.text)),
    },
  };
};
const signed = await measure(),
  unsigned = await measure();
const changes = { text: 0, newFull: 0, lostFull: 0, newMiss: 0, recovered: 0, gained: 0, lost: 0 };
for (const [i, left] of signed.documents.entries()) {
  const right = unsigned.documents[i]!;
  changes.text += Number(left.text !== right.text);
  for (const [j, a] of left.targets.entries()) {
    const b = right.targets[j]!;
    changes.newFull += Number(a.includes(0) && !b.includes(0));
    changes.lostFull += Number(!a.includes(0) && b.includes(0));
    changes.newMiss += Number(a.includes(1) && !b.includes(1));
    changes.recovered += Number(!a.includes(1) && b.includes(1));
    for (const [k, value] of a.entries()) {
      changes.gained += Number(!value && b[k]);
      changes.lost += Number(value && !b[k]);
    }
  }
}
const reportData = {
  id,
  host: hardware(),
  source: sourceHash(),
  probe: sources(["scripts/edition2/replicate.ts", "scripts/edition2/integer.ts"]),
  corpus: digest(rows),
  graphs,
  signed: signed.summary,
  unsigned: unsigned.summary,
  changes,
};
mkdirSync(".benchmark/edition2", { recursive: true });
writeFileSync(".benchmark/edition2/replication.json", JSON.stringify(reportData, null, 2) + "\n", {
  flag: "wx",
});
console.log(changes);
