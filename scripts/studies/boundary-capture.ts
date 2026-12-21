/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { SpanDecoder } from "../../src/core/detect/semantic/gliner/decoder.ts";
import { SpanProcessor } from "../../src/core/detect/semantic/gliner/processor.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type {
  ProcessorBatch,
  GlinerEntity,
  OrtSession,
} from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import {
  captions,
  challenge,
  pairedCaptions,
  palette,
  tails,
  locations,
} from "./boundary-challenge.ts";
import { desktopCases } from "./desktop-choice.ts";
import { modelView } from "./style-projection.ts";

export const boundaryCases = (suite: string) => {
  if (suite === "challenge") return challenge();
  if (suite === "locations") return locations();
  if (suite === "tails") return tails();
  if (suite === "palette") return palette();
  if (suite === "pairs") return pairedCaptions();
  if (suite === "captions") return captions();
  if (["shift-short", "incidents", "develop", "history", "terminal", "variable"].includes(suite))
    return desktopCases(suite);
  if (suite === "pilot" || suite === "transfer")
    return desktopCases("context-" + suite).filter((r) => r.format === "alone");
  if (suite === "painted") return desktopCases(suite).filter((r) => r.id.endsWith("/0"));
  if (suite === "independent" || suite === "sealed") return desktopCases(suite);
  throw Error("Unknown suite");
};

export const compactGrid = (b: ProcessorBatch, kept: number[], width: number) => {
  const n = kept.length;
  assert(n > 0 && n === b.wordsMasks[0]!.filter(Boolean).length);
  const spanIdxs = Array.from({ length: n * width }, (_, i) => {
    const start = Math.floor(i / width);
    return [start, Math.min(n - 1, start + (i % width))];
  });
  const pick = (offsets: number[][]) => [kept.map((i) => offsets[0]![i]!)];
  return {
    ...b,
    batchTokens: [kept.map((i) => b.batchTokens[0]![i]!)],
    textLengths: [n],
    spanIdxs: [spanIdxs],
    spanMasks: [spanIdxs.map(() => true)],
    batchWordsStartIdx: pick(b.batchWordsStartIdx),
    batchWordsEndIdx: pick(b.batchWordsEndIdx),
  };
};
const tensors = (p: ProcessorBatch) => {
  const ints = (data: number[], dims: number[]) => new ort.Tensor("int64", data.map(BigInt), dims);
  const size = p.inputsIds[0]!.length,
    spans = p.spanIdxs[0]!.length;
  return {
    input_ids: ints(p.inputsIds.flat(), [1, size]),
    attention_mask: ints(p.attentionMasks.flat(), [1, size]),
    words_mask: ints(p.wordsMasks.flat(), [1, size]),
    text_lengths: ints(p.textLengths, [1, 1]),
    span_idx: ints(p.spanIdxs.flat(2), [1, spans, 2]),
    span_mask: new ort.Tensor("bool", p.spanMasks.flat(), [1, spans]),
  };
};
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
  const processor = new SpanProcessor(spec, tokenizer),
    decoder = new SpanDecoder(spec),
    config = resolveConfig();
  const session = await ort.InferenceSession.create(base + spec.files.weights, {
    intraOpNumThreads: 4,
    interOpNumThreads: 1,
  });
  let logits: ArrayLike<number> | undefined;
  const capture: OrtSession = {
    run: async (feeds) => {
      const output = await (session as unknown as OrtSession).run(feeds);
      logits = output.logits!.data;
      return output;
    },
  };
  const cache = new Map<string, Record<string, GlinerEntity[]>>();
  class Probe extends Gliner {
    mode = "original";
    override async extractEntities(
      text: string,
      labels: readonly string[],
      options: { threshold?: number } = {},
    ) {
      const key = digest([text, labels, options]);
      const hit = cache.get(key);
      if (hit) return hit[this.mode]!;
      const original = await super.extractEntities(text, labels, options);
      const b = processor.prepareBatch([text], [...labels]);
      const kept = b.batchTokens[0]!.flatMap((w, i) => (tokenizer.encode(w).length ? [i] : []));
      const decode = (batch: ProcessorBatch, n: number, data: ArrayLike<number>) => {
        assert.equal(data.length, n * labels.length * spec.maxWidth);
        return decoder
          .decode({
            batchSize: 1,
            inputLength: n,
            entityCount: labels.length,
            texts: [text],
            charStartOffsets: batch.batchWordsStartIdx,
            charEndOffsets: batch.batchWordsEndIdx,
            idToClass: b.idToClass,
            modelOutput: data,
            threshold: options.threshold!,
            flatNer: true,
          })[0]!
          .map(([text, start, end, label, score]) => ({ text, start, end, label, score }));
      };
      const n = b.textLengths[0]!;
      assert.deepEqual(original, decode(b, n, logits!));
      let compact = original,
        aligned = original;
      if (kept.length === 0) {
        compact = [];
        aligned = [];
      } else if (n !== kept.length) {
        const reduced = compactGrid(b, kept, spec.maxWidth);
        aligned = decode(reduced, n, logits!);
        const result = await session.run(tensors(reduced));
        compact = decode(reduced, kept.length, result.logits!.data as Float32Array);
      }
      const entry: Record<string, GlinerEntity[]> = { original, aligned, compact };
      cache.set(key, entry);
      return entry[this.mode]!;
    }
  }
  const model = new Probe(
    capture,
    (kind, values, dims) => new ort.Tensor(kind, values as bigint[], dims),
    tokenizer,
    spec,
  );
  const run = async (text: string, mode: string) => {
    model.mode = mode;
    const spans = await detectSemantic(text, config.detectors, model, config.semantic.threshold);
    return spans.map(({ start, end, score, type, detector }) => ({
      start,
      end,
      score,
      type,
      detector,
    }));
  };
  try {
    writeFileSync(file, "", { flag: "wx" });
    for (const suite of suites) {
      for (const [i, row] of boundaryCases(suite).entries()) {
        const start = performance.now();
        const original = await run(row.input, "original"),
          aligned = await run(row.input, "aligned"),
          compact = await run(row.input, "compact");
        const visible = await run(modelView(row.input).text, "aligned");
        appendFileSync(
          file,
          JSON.stringify({
            suite,
            i,
            input: digest(row.input),
            original,
            aligned,
            compact,
            visible,
            ms: performance.now() - start,
          }) + "\n",
        );
        if ((i + 1) % 256 === 0) console.log(suite, i + 1);
      }
    }
  } finally {
    await session.release();
  }
};
if (import.meta.main) await main();
