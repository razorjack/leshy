/// <reference types="node" />
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { SpanDecoder } from "../../src/core/detect/semantic/gliner/decoder.ts";
import { SpanProcessor } from "../../src/core/detect/semantic/gliner/processor.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type {
  GlinerEntity,
  MakeTensor,
  OrtSession,
} from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import type { Prediction } from "../climb/evaluate.ts";
import { desktopCases } from "./desktop-choice.ts";
import { readDesktopPass } from "./desktop-report.ts";

const id = "gliner-x-small";
const spec = models[id]!;
const read = (file: string) => readFileSync(directory(id) + "/" + file);
const json = (file: string) => JSON.parse(read(file).toString("utf8"));
export const tokenizer = glinerTokenizer(
  new Tokenizer(json(spec.files.tokenizer), json(spec.files.tokenizerConfig)),
  spec.tokenizerStyle,
);
const processor = new SpanProcessor(spec, tokenizer);
const decoder = new SpanDecoder(spec);
const config = resolveConfig();

export const predictions = (file: string, suite: string, model: string) => {
  const pass = readDesktopPass(file);
  const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  assert.equal(pass.model, model + "-trace");
  assert.equal(pass.suite, suite);
  assert.equal(pass.corpus, digest(desktopCases(suite)));
  assert.equal(digest(trace), traceDigest);
  assert.equal(trace.length, pass.records.length);
  return { trace, records: pass.records };
};

const remap = (
  text: string,
  labels: readonly string[],
  threshold: number,
  scores: Float32Array,
) => {
  const b = processor.prepareBatch([text], [...labels]);
  const words = b.batchTokens[0]!;
  const kept = words.flatMap((word, i) => (tokenizer.encode(word).length ? [i] : []));
  assert.equal(kept.length, b.wordsMasks[0]!.filter(Boolean).length);
  assert.equal(scores.length, words.length * spec.maxWidth * labels.length);
  const decode = (aligned: boolean) => {
    const offsets = (raw: number[][]) => (aligned ? [kept.map((i) => raw[0]![i]!)] : raw);
    return decoder
      .decode({
        batchSize: 1,
        inputLength: words.length,
        entityCount: labels.length,
        texts: [text],
        charStartOffsets: offsets(b.batchWordsStartIdx),
        charEndOffsets: offsets(b.batchWordsEndIdx),
        idToClass: b.idToClass,
        modelOutput: scores,
        threshold,
        flatNer: true,
      })[0]!
      .map(([text, start, end, label, score]) => ({ text, start, end, label, score }));
  };
  const skipped = words.length - kept.length;
  const raw = decode(false),
    aligned = decode(true);
  if (!skipped) assert.deepEqual(aligned, raw);
  return { raw, aligned, skipped, words: words.length };
};

const tensor: MakeTensor = (kind, data, dims) => new ort.Tensor(kind, data as bigint[], dims);
export const loadPaired = async (
  onInput?: (shape: number[], ids: number[]) => void,
  inspect?: (call: {
    text: string;
    labels: readonly string[];
    threshold: number;
    logits: Float32Array;
    raw: GlinerEntity[];
    aligned: GlinerEntity[];
  }) => void,
) => {
  await verifyWeights(id);
  ort.env.wasm.numThreads = 6;
  const session = await ort.InferenceSession.create(read(spec.files.weights), {
    executionProviders: ["wasm"],
  });
  let logits: Float32Array | undefined;
  let inputs = "";
  const capture: OrtSession = {
    run: async (feeds) => {
      const hash = createHash("sha256");
      for (const [name, value] of Object.entries(feeds)) {
        const t = value as ort.Tensor;
        if (name === "input_ids")
          onInput?.([...t.dims], Array.from(t.data as BigInt64Array, Number));
        hash.update(JSON.stringify([name, t.dims, t.type]));
        hash.update(t.data as BigInt64Array | Uint8Array);
      }
      inputs = hash.digest("hex");
      const result = await (session as unknown as OrtSession).run(feeds);
      const scores = result.logits!.data;
      assert(scores instanceof Float32Array);
      logits = scores;
      return result;
    },
  };
  const windows: { inputs: string; scores: string; words: number; skipped: number }[] = [];
  const pending: { key: string; entities: GlinerEntity[] }[] = [];
  // Feed both decodes through the original condensation, window and deduplication code.
  class Paired extends Gliner {
    corrected = false;
    override async extractEntities(
      text: string,
      labels: readonly string[],
      options: { threshold?: number } = {},
    ) {
      const key = digest([text, labels, options]);
      if (this.corrected) {
        const next = pending.shift();
        assert(next && next.key === key);
        return next.entities;
      }
      logits = undefined;
      const reference = await super.extractEntities(text, labels, options);
      assert(logits);
      const { raw, aligned, skipped, words } = remap(text, labels, options.threshold!, logits);
      assert.deepEqual(raw, reference);
      inspect?.({ text, labels, threshold: options.threshold!, logits, raw, aligned });
      windows.push({
        inputs,
        scores: createHash("sha256")
          .update(logits as Float32Array)
          .digest("hex"),
        words,
        skipped,
      });
      pending.push({ key, entities: aligned });
      return raw;
    }
  }
  const model = new Paired(capture, tensor, tokenizer, spec);
  const run = async (input: string, corrected: boolean) => {
    model.corrected = corrected;
    const spans = await detectSemantic(input, config.detectors, model, config.semantic.threshold);
    return spans.map(({ start, end, detector, type, score }) => ({
      start,
      end,
      detector,
      type,
      score,
    }));
  };
  const pair = async (input: string) => {
    const original = await run(input, false);
    const aligned = await run(input, true);
    assert.equal(pending.length, 0);
    return { original, aligned, windows: windows.splice(0) };
  };
  return { pair, release: () => session.release() };
};

if (import.meta.main) {
  const [suite, file, out, limit] = process.argv.slice(2);
  if (!suite || !["sealed", "independent"].includes(suite) || !file || !out)
    throw Error("Expected suite, GLiNER trace and new JSONL file");
  const { trace } = predictions(file, suite, "gliner");
  const rows = desktopCases(suite);
  const model = await loadPaired();
  const bounds = (spans: Prediction[]) => spans.map((s) => [s.start, s.end, s.detector, s.type]);
  let different = 0;
  try {
    writeFileSync(out, "", { flag: "wx" });
    for (const [i, row] of rows.entries()) {
      if (limit && i >= Number(limit)) break;
      const { original, aligned, windows } = await model.pair(row.input);
      assert.deepEqual(bounds(original), bounds(trace[i]!));
      if (!original.every((v, k) => v.score === trace[i]![k]!.score)) different++;
      appendFileSync(
        out,
        JSON.stringify({ i, input: digest(row.input), windows, original, aligned }) + "\n",
      );
      if (i < 2 || (i + 1) % 96 === 0) console.log({ completed: i + 1, different });
    }
    console.log("Score differences", different);
  } finally {
    await model.release();
  }
}
