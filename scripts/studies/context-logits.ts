/// <reference types="node" />
import { closeSync, openSync, readFileSync, writeSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import { classifyWindows } from "../../src/core/detect/semantic/classifier.ts";
import { backends, directory } from "../benchmark/v1/models.ts";
import { tensor } from "../benchmark/classifier.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymUnits, nymInference } from "../climb/nym.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopCases } from "./desktop-choice.ts";

export type TokenVote = [
  start: number,
  end: number,
  winner: number,
  probability: number,
  person: number,
  org: number,
];
export interface ContextRecord {
  id: string;
  adapter: Prediction[];
  votes: TokenVote[];
}

export const tokenVote = (labels: string[], scores: Float32Array) => {
  if (scores.length !== labels.length || !scores.length) throw Error("Incomplete scores");
  const max = Math.max(...scores);
  let total = 0,
    person = 0,
    org = 0;
  for (const [j, label] of labels.entries()) {
    const weight = Math.exp(scores[j]! - max);
    total += weight;
    if (/^[BI]-(GIVEN_NAME|SURNAME)$/.test(label)) person += weight;
    if (/^[BI]-COMPANY_NAME$/.test(label)) org += weight;
  }
  if (!Number.isFinite(total)) throw Error("Nonfinite token scores");
  return [scores.indexOf(max), 1 / total, person / total, org / total] as const;
};

const load = async () => {
  await verifyWeights("nym-small");
  const dir = directory("nym-small") + "/";
  const read = (name: string) => JSON.parse(readFileSync(dir + name + ".json", "utf8"));
  const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
  const labels = Object.values<string>(read("config").id2label);
  const model = backends["nym-small"].files.find((f) => f.endsWith(".onnx"))!;
  const session = await ort.InferenceSession.create(dir + basename(model), {
    intraOpNumThreads: 1,
  });
  const cache = new Map<string, Float32Array>();
  let calls = 0;
  const infer = async (ids: number[]) => {
    const key = ids.join(",");
    const prior = cache.get(key);
    if (prior) return prior;
    calls++;
    const outputs = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    const logits = outputs.logits?.data;
    if (!(logits instanceof Float32Array)) throw Error("Missing logits");
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, logits);
    return logits;
  };
  const nym = nymInference(tokenizer, labels, infer);
  const trace = async (input: string) => {
    const adapter = await predict(input, nym);
    if (!adapter) throw Error("Nym failure");
    const { ids, tokens } = tokenizer.encode(input);
    const before = calls;
    const logits = await classifyWindows(ids, labels.length, infer, async () => {});
    if (calls !== before) throw Error("Missing primary window");
    const votes: TokenVote[] = [];
    for (const { start, end, position } of nymUnits(input, tokens)) {
      if (!/\p{L}/u.test(input.slice(start, end))) continue;
      const offset = position * labels.length;
      const scores = logits.subarray(offset, offset + labels.length);
      votes.push([start, end, ...tokenVote(labels, scores)]);
    }
    return { id: digest(input), adapter, votes };
  };
  return { trace, labels, release: () => session.release(), calls: () => calls };
};

if (import.meta.main) {
  const [suite, file] = process.argv.slice(2);
  if (
    !suite ||
    !file ||
    ![
      "context-pilot",
      "context-transfer",
      "incidents",
      "printed",
      "variable",
      "independent",
      "sealed",
      "history",
      "line-edits",
      "shift",
    ].includes(suite)
  )
    throw Error("Specify a synthetic suite and new ledger");
  const rows = desktopCases(suite);
  const fd = openSync(file, "wx");
  const reader = await load();
  try {
    const header = { suite, corpus: digest(rows), labels: reader.labels };
    writeSync(fd, JSON.stringify(header) + "\n");
    for (const [i, row] of rows.entries()) {
      const data = await reader.trace(row.input);
      writeSync(fd, JSON.stringify(data) + "\n");
      if ((i + 1) % 512 === 0 || i + 1 === rows.length)
        console.log(suite, i + 1, reader.calls(), new Date().toISOString());
    }
  } finally {
    closeSync(fd);
    await reader.release();
  }
}
