import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import type { Span } from "../../src/core/types.ts";
import { candidates } from "./models.ts";

interface Unit {
  position: number;
  start: number;
  end: number;
}

const newmeanTokens = (input: string, tokenizer: Tokenizer) => {
  const { ids, tokens } = tokenizer.encode(input);
  const units: Unit[] = [];
  let cursor = 0;
  for (let position = 1; position < tokens.length - 1; position++) {
    const piece = tokens[position]!.replace(/^▁/, "");
    if (!piece) continue;
    while (/\s/.test(input.charAt(cursor))) cursor++;
    if (!input.startsWith(piece, cursor))
      throw new Error("Unaligned token " + piece + " in " + input);
    units.push({ position, start: cursor, end: cursor + piece.length });
    cursor += piece.length;
  }
  if (input.slice(cursor).trim()) throw new Error("Incomplete token alignment");
  return { ids, units };
};

// BalticML labels the first subtoken of each word. Leading whitespace belongs
// to the tokenizer input but stays outside the replacement.
const balticTokens = (input: string, tokenizer: Tokenizer) => {
  const ids = [tokenizer.token_to_id("<bos>")!];
  const units: Unit[] = [];
  for (const match of input.matchAll(/\s*([\p{L}\p{N}]+|\S)/gu)) {
    const end = match.index + match[0].length;
    units.push({ position: ids.length, start: end - match[1]!.length, end });
    ids.push(...tokenizer.encode(match[0], { add_special_tokens: false }).ids);
  }
  ids.push(tokenizer.token_to_id("<eos>")!);
  return { ids, units };
};

const owners = new Map([
  ["PERSON", "person"],
  ["PERSON_L2", "person"],
  ["NAME", "person"],
  ["ORG", "org"],
  ["ADDRESS", "address"],
]);

const classify = (logits: Float32Array, labels: string[], position: number) => {
  const scores = logits.subarray(position * labels.length, (position + 1) * labels.length);
  const best = Math.max(...scores);
  const tag = labels[scores.indexOf(best)]!;
  const probability = 1 / scores.reduce((sum, score) => sum + Math.exp(score - best), 0);
  return { tag, probability };
};

const decode = (input: string, units: Unit[], logits: Float32Array, labels: string[]) => {
  const spans: Span[] = [];
  let active: Span | undefined;
  for (const { position, start, end } of units) {
    const { tag, probability } = classify(logits, labels, position);
    const type = owners.get(tag.slice(2));
    if (!type) {
      active = undefined;
      continue;
    }
    if (tag.startsWith("I-") && active?.type === type) {
      active.end = end;
      active.text = input.slice(active.start, end);
      active.score = Math.min(active.score, probability);
      continue;
    }
    active = {
      start,
      end,
      text: input.slice(start, end),
      type,
      detector: type,
      source: "semantic",
      score: probability,
    };
    spans.push(active);
  }
  return spans;
};

const tensor = (numbers: number[]) =>
  new ort.Tensor("int64", BigInt64Array.from(numbers, BigInt), [1, numbers.length]);

export const loadClassifier = async (backend: string) => {
  const model = candidates.get(backend);
  if (!model) throw new Error("Unknown classifier " + backend);
  const directory = ".benchmark/" + model.repo + "/";
  const read = <T>(file: string): T => JSON.parse(readFileSync(directory + file, "utf8")) as T;
  const tokenizer = new Tokenizer(read("tokenizer.json"), read("tokenizer_config.json"));
  const labels = Object.values(read<{ id2label: Record<string, string> }>("config.json").id2label);
  const session = await ort.InferenceSession.create(directory + model.weights);
  const tokenize = backend === "baltic" ? balticTokens : newmeanTokens;
  return async (input: string) => {
    const { ids, units } = tokenize(input, tokenizer);
    if (ids.length > 256) throw new Error("Benchmark input exceeds one window");
    const output = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    const logits = output.logits?.data;
    if (!(logits instanceof Float32Array) || logits.length !== ids.length * labels.length)
      throw new Error("Unexpected output");
    return decode(input, units, logits, labels);
  };
};
