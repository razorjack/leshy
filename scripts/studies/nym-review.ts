/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import { scrub } from "../../src/core/engine.ts";
import { classifyWindows } from "../../src/core/detect/semantic/classifier.ts";
import { backends, directory } from "../benchmark/v1/models.ts";
import { tensor } from "../benchmark/classifier.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymUnits, nymInference } from "../climb/nym.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { identityMass, review, reviewCutoff, suggestion } from "./soft-evidence.ts";

const [reference, destination] = process.argv.slice(2);
if (!reference || !destination)
  throw Error("Supply the raw Nym Electron reference and a new output file");
const pass = readDesktopPass(reference);
if (!["independent", "incidents", "variable", "printed", "edits"].includes(pass.suite))
  throw Error("Unexpected review panel");
const rows = desktopCases(pass.suite);
if (
  !["nym", "nym-cache"].includes(pass.model) ||
  desktopReport(rows, pass, pass).delta.validPairs !== rows.length
)
  throw Error("Expected complete Nym reference");
await verifyWeights("nym-small");
const dir = directory("nym-small") + "/";
const read = <T>(name: string): T => JSON.parse(readFileSync(dir + name + ".json", "utf8"));
const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
const labels = Object.values(read<{ id2label: Record<string, string> }>("config").id2label);
const weights = backends["nym-small"].files.find((f) => f.endsWith(".onnx"))!;
const session = await ort.InferenceSession.create(dir + basename(weights), {
  intraOpNumThreads: 1,
});
const { config, select } = desktopNym({});
const cache = new Map<string, Float32Array>();
const infer = async (ids: number[]) => {
  const key = ids.join(",");
  const prior = cache.get(key);
  if (prior) return prior;
  const result = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map(() => 1)),
  });
  const data = result.logits?.data;
  if (!(data instanceof Float32Array)) throw Error("Missing logits");
  cache.set(key, data);
  return data;
};
const predict = nymInference(tokenizer, labels, infer);
const observations = [];
let different = 0;
try {
  for (const [i, row] of rows.entries()) {
    cache.clear();
    const spans = select(row.input, await predict(row.input));
    const result = desktopOutcome(
      row,
      await scrub(row.input, { config, semantic: async () => spans }),
    );
    if (result.violations || result.nested) throw Error("Invalid native output");
    if (digest(result) !== digest(pass.records[i])) different++;
    const { ids, tokens } = tokenizer.encode(row.input);
    const units = nymUnits(row.input, tokens);
    const calls = cache.size;
    const logits = await classifyWindows(ids, labels.length, infer, async () => {});
    if (calls !== cache.size) throw Error("Unexpected additional model call");
    const scores = units.map(({ position: p }) =>
      identityMass(labels, logits.subarray(p * labels.length, (p + 1) * labels.length)),
    );
    const point = suggestion(row, result, units, scores);
    if (pass.suite === "incidents") point.incident = row.id.split("/").slice(0, 2).join("/");
    if (pass.suite === "edits") point.incident = row.id.split("/")[0]!;
    observations.push(point);
    if ((i + 1) % 192 === 0)
      console.error(
        i + 1,
        "records,",
        different,
        "different from Electron",
        new Date().toISOString(),
      );
  }
} finally {
  await session.release();
}
writeFileSync(destination, JSON.stringify(observations), { flag: "wx" });
let header = true;
const original = pass.suite === "independent";
for (const style of original ? ["all", "plain", "block", "target"] : [pass.suite]) {
  const subset = observations.filter((r) => !original || style === "all" || r.format === style);
  for (const entry of review(subset, original ? undefined : reviewCutoff)) {
    const summary = { style, different, ...entry };
    if (header) console.log(Object.keys(summary).join(","));
    header = false;
    console.log(Object.values(summary).join(","));
  }
}
