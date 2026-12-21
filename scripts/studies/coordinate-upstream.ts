/// <reference types="node" />
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import ts from "typescript";
import type { ProcessorBatch, RawSpan } from "../../src/core/detect/semantic/gliner/types.ts";
import { SpanProcessor } from "../../src/core/detect/semantic/gliner/processor.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { directory } from "../benchmark/v1/models.ts";

const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
// Only load the four inspected, self-contained files. Transpilation drops
// GLiNER.js's type-only dependency on its inference runtime.
const upstream = async (file: string, hash: string) => {
  const raw = readFileSync(process.argv[2] + "/" + file);
  assert.equal(sha(raw), hash);
  let code = raw.toString("utf8");
  if (file.endsWith(".ts"))
    code = ts.transpileModule(code, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
};
const id = "gliner-multi-pii";
const config = models[id]!;
const read = (file: string) => {
  const path = directory(id) + "/" + file;
  const bytes = readFileSync(path);
  assert(
    readFileSync("docs/evaluation/v1/models.sha256", "utf8")
      .split("\n")
      .includes(sha(bytes) + "  " + path),
  );
  return bytes;
};
const tokenizer = new Tokenizer(
  JSON.parse(read(config.files.tokenizer).toString()),
  JSON.parse(read(config.files.tokenizerConfig).toString()),
);
const api = {
  encode: (word: string) =>
    Array.from(tokenizer.encode(word, { add_special_tokens: true }).ids, Number),
  sep_token_id: 2,
};
const local = new SpanProcessor(config, glinerTokenizer(tokenizer, "mdeberta"));
const labels = ["person"];
const width = config.maxWidth;
const feeds = (b: ProcessorBatch) => {
  const ints = (data: number[], dims: number[]) => new ort.Tensor("int64", data.map(BigInt), dims);
  const tokens = b.inputsIds[0]!.length,
    spans = b.spanIdxs[0]!.length;
  return {
    input_ids: ints(b.inputsIds.flat(), [1, tokens]),
    attention_mask: ints(b.attentionMasks.flat(), [1, tokens]),
    words_mask: ints(b.wordsMasks.flat(), [1, tokens]),
    text_lengths: ints(b.textLengths, [1, 1]),
    span_idx: ints(b.spanIdxs.flat(2), [1, spans, 2]),
    span_mask: new ort.Tensor("bool", b.spanMasks.flat(), [1, spans]),
  };
};
const run = async (prefix: string) => {
  const parent = await upstream(
    "lmoe-processor.js",
    "2a91923086c896a11c56d86e706f5de77ed040f1e7c92f0b2e4706bfafd21ac7",
  );
  const ancestry = await upstream(
    "processor.ts",
    "8c504138d7536b8873e341bf75f1195f14f73a32ec9ea9c97f4cc07bddebccf1",
  );
  const lmoe = new parent.SpanProcessor(config, api, new parent.WhitespaceTokenSplitter());
  const js = new ancestry.SpanProcessor(
    { max_width: width },
    api,
    new ancestry.WhitespaceTokenSplitter(),
  );
  const a = await upstream(
    "lmoe-decoder.js",
    "781130b3d1199a804749722b57ef87d475acb4e7731c4d48abbbe06861c40510",
  );
  const b = await upstream(
    "decoder.ts",
    "b2543a873b772ef213f618acedc9baf4dabc97da970e78fd977c5f213db99a46",
  );
  const first = new a.SpanDecoder(config),
    second = new b.SpanDecoder({});
  const batch = (text: string) => {
    const data: ProcessorBatch = lmoe.prepareBatch([text], labels);
    assert.deepEqual(data, js.prepareBatch([text], labels));
    assert.deepEqual(data, local.prepareBatch([text], labels));
    return data;
  };
  assert.deepEqual(api.encode("\x1b"), [1, 2]);
  const phrase = prefix + " Ada Lovelace";
  const texts = [phrase + "\x1b", "\x1b" + phrase, "!" + phrase];
  const batches = texts.map(batch);
  const inputs = batches.map(feeds);
  for (const key of Object.keys(inputs[0]!) as (keyof ReturnType<typeof feeds>)[])
    assert.deepEqual(inputs[0]![key].data, inputs[1]![key].data);
  assert.notDeepEqual(inputs[1]!.words_mask.data, inputs[2]!.words_mask.data);
  const decode = (index: number, scores: number[], aligned: boolean, threshold = 0.5) => {
    const p = batches[index]!;
    const keep = p.batchTokens[0]!.map((word) => api.encode(word).length > 2);
    const lookup = (offsets: number[][]) =>
      aligned ? [offsets[0]!.filter((_, j) => keep[j])] : offsets;
    const args = [
      1,
      p.textLengths[0]!,
      1,
      [texts[index]],
      [0],
      lookup(p.batchWordsStartIdx),
      lookup(p.batchWordsEndIdx),
      p.idToClass,
      scores,
    ];
    const left: RawSpan[][] = first.decode(...args, { flatNer: true, threshold });
    const right: RawSpan[][] = second.decode(
      1,
      p.textLengths[0],
      width,
      ...args.slice(2),
      true,
      threshold,
      false,
    );
    assert.deepEqual(left, right);
    return left[0]!.map((s) => s[0]);
  };
  const words = prefix.split(" ");
  const fixed = Array<number>(width * (words.length + 3)).fill(-10);
  fixed[width * words.length + 1] = 10;
  const compare = (scores: number[], threshold = 0.5) =>
    [0, 1].map((i) => ({
      original: decode(i, scores, false, threshold),
      aligned: decode(i, scores, true, threshold),
    }));
  const result = compare(fixed);
  assert.deepEqual(result, [
    { original: ["Ada Lovelace"], aligned: ["Ada Lovelace"] },
    { original: [words.at(-1) + " Ada"], aligned: ["Ada Lovelace"] },
  ]);
  assert.deepEqual(decode(2, fixed, true), decode(2, fixed, false));
  console.log("Fixed", JSON.stringify(result));
  ort.env.wasm.numThreads = 2;
  const session = await ort.InferenceSession.create(read(config.files.weights), {
    executionProviders: ["wasm"],
  });
  try {
    const output = await session.run(inputs[0]!);
    const logits = output.logits!.data;
    assert(logits instanceof Float32Array);
    assert.equal(logits.length, fixed.length);
    for (const threshold of [0.5, 0.35])
      console.log(
        "Model",
        prefix,
        threshold,
        Math.max(...logits),
        JSON.stringify(compare(Array.from(logits), threshold)),
      );
  } finally {
    await session.release();
  }
};
if (import.meta.main) for (const prefix of ["Owner", "My name is"]) await run(prefix);
