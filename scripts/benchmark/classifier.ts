import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import { decode, newmeanTokens, type Unit } from "../../src/core/detect/semantic/classifier.ts";
import { candidates } from "./models.ts";

// BalticML labels the first subtoken of each word. Leading whitespace belongs
// to the tokenizer input but stays outside the replacement.
export const balticTokens = (input: string, tokenizer: Tokenizer) => {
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

export const tensor = (numbers: number[]) =>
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
