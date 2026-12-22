import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { predict, type Prediction } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { panel, expand } from "./incidents.ts";

const [dir, model] = process.argv.slice(2);
assert(dir && model && ["gliner", "nym", "demo"].includes(model));
const runtime = async () => {
  if (model === "demo") return (await import("../shipping.ts")).loadDemo(true);
  if (model === "nym") return (await import("../budget-capture.ts")).loadNym();
  return (await import("../wasm-desktop.ts")).loadWasm();
};
const rows = panel().flatMap(expand);
const adapter = await runtime();
const data: Prediction[][] = [];
try {
  for (const row of rows) {
    const entries = await predict(row.input, adapter.infer);
    assert(entries, row.id);
    data.push(entries);
  }
  const corpus = digest(rows);
  const hash = digest(data);
  writeFileSync(dir + "/" + model + ".json", JSON.stringify({ corpus, model, hash, data }), {
    flag: "wx",
  });
  console.log(model, data.length, corpus, hash);
} finally {
  await adapter.release();
}
