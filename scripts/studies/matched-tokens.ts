/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { balticTokens } from "../benchmark/classifier.ts";
import { directory, type Backend } from "../benchmark/v1/models.ts";
import { digest } from "../climb/score.ts";
import { contextTargets, suffixes } from "./matched-context.ts";

const counter = (id: Backend) => {
  const read = (file: string) =>
    JSON.parse(readFileSync(directory(id) + "/" + file + ".json", "utf8"));
  const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
  const gliner = models[id];
  if (gliner) {
    const encoder = glinerTokenizer(tokenizer, gliner.tokenizerStyle);
    const splitter = new WordSplitter();
    // The label prompt and special tokens are constant across each comparison.
    return (input: string) =>
      Array.from(splitter.split(input), ([word]) => encoder.encode(word)).flat();
  }
  if (id === "baltic") return (input: string) => balticTokens(input, tokenizer).ids;
  return (input: string) => tokenizer.encode(input).ids;
};

export const verifyLengths = (id: Backend) => {
  const encode = counter(id);
  const lengths = [];
  for (const { input, id: target } of contextTargets()) {
    const sequences = suffixes.map((suffix) => encode(input + suffix));
    const sizes = new Set(sequences.map((sequence) => sequence.length));
    const distinct = new Set(sequences.map((sequence) => sequence.join(",")));
    const size = sequences[0]!.length;
    if (sizes.size !== 1 || distinct.size !== suffixes.length || size > 200)
      throw new Error("Unmatched or indistinguishable suffix at " + id + "/" + target);
    lengths.push(size);
  }
  return { maxTokens: Math.max(...lengths), lengths: digest(lengths) };
};
