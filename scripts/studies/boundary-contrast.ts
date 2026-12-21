/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import * as web from "onnxruntime-web";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type { OrtSession } from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { boundaryCases } from "./boundary-capture.ts";
import { modelView } from "./style-projection.ts";

const extra = ["software", "user interface element", "technical term", "action"];
const main = async () => {
  const [file, ...suites] = process.argv.slice(2);
  if (!file || !suites.length) throw Error("Expected output file and suites");
  const id = "gliner-x-small",
    spec = models[id]!,
    base = "public/models/" + id + "/";
  await verifyWeights(id);
  const json = (f: string) => JSON.parse(readFileSync(base + f, "utf8"));
  const tokenizer = glinerTokenizer(
    new Tokenizer(json(spec.files.tokenizer), json(spec.files.tokenizerConfig)),
    spec.tokenizerStyle,
  );
  const config = resolveConfig();
  const person = config.detectors.find((d) => d.id === "person");
  assert(person?.kind === "semantic");
  const detectors = [
    ...config.detectors,
    ...extra.map((label) => ({ ...person, id: label, labels: [label], threshold: 0.25 })),
  ];
  const wasm = suites.some((s) => s === "independent" || s === "sealed");
  web.env.wasm.numThreads = 6;
  const session = wasm
    ? await web.InferenceSession.create(readFileSync(base + spec.files.weights), {
        executionProviders: ["wasm"],
      })
    : await ort.InferenceSession.create(base + spec.files.weights, {
        intraOpNumThreads: 3,
        interOpNumThreads: 1,
      });
  const model = new Gliner(
    session as unknown as OrtSession,
    (kind, values, dims) =>
      wasm
        ? new web.Tensor(kind, values as bigint[], dims)
        : new ort.Tensor(kind, values as bigint[], dims),
    tokenizer,
    spec,
  );
  const seen = new Set<string>();
  try {
    writeFileSync(file, "", { flag: "wx" });
    for (const suite of suites) {
      for (const row of boundaryCases(suite)) {
        const { text } = modelView(row.input);
        const input = digest(text);
        if (seen.has(input)) continue;
        seen.add(input);
        if (seen.size % 96 === 0) console.log(suite, seen.size);
        const start = performance.now();
        const spans = await detectSemantic(text, detectors, model, config.semantic.threshold);
        const votes = spans.map(({ start, end, detector, score }) => ({
          start,
          end,
          score,
          technical: extra.includes(detector),
        }));
        appendFileSync(
          file,
          JSON.stringify({ input, votes, ms: performance.now() - start }) + "\n",
        );
      }
      console.log(suite, seen.size);
    }
  } finally {
    await session.release();
  }
};
if (import.meta.main) await main();
