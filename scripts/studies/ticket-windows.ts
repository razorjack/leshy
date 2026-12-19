/// <reference types="node" />
import { deepStrictEqual } from "node:assert";
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { WindowCache } from "../../src/core/detect/semantic/detect.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { newmeanTokens } from "../../src/core/detect/semantic/classifier.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { directory } from "../benchmark/v1/models.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { loadDemo } from "./shipping.ts";
import { loadWasm } from "./wasm-desktop.ts";

const verifyTokens = (backend: string) => {
  if (backend === "wasm") {
    const splitter = new WordSplitter();
    return (input: string, flat: string) => {
      const words = Array.from(splitter.split(input));
      deepStrictEqual(Array.from(splitter.split(flat)), words);
      return words.length;
    };
  }
  if (backend !== "demo-wasm") throw Error("Expected wasm or demo-wasm");
  const read = (file: string) =>
    JSON.parse(readFileSync(directory("pii-small") + "/" + file, "utf8"));
  const tokenizer = new Tokenizer(read("tokenizer.json"), read("tokenizer_config.json"));
  return (input: string, flat: string) => {
    const tokens = newmeanTokens(input, tokenizer);
    deepStrictEqual(newmeanTokens(flat, tokenizer), tokens);
    return tokens.ids.length;
  };
};

export const uncondensedRuntime = async (backend: string) => {
  const verify = verifyTokens(backend);
  const cache = new WindowCache();
  const { infer, release } = backend === "wasm" ? await loadWasm(cache) : await loadDemo(true);
  const measure = async (input: string, index: number) => {
    // Leave offsets intact for resolution against the original text.
    const flat = input.replaceAll("\n", " ");
    const length = verify(input, flat);
    if (condense(flat).text !== flat) throw Error("Still condensed");
    const entries = await predict(flat, infer);
    if (!entries) throw Error("Missing prediction at " + index);
    restore(input, entries);
    if (backend === "wasm" && index % 192 < 2) {
      cache.clear();
      deepStrictEqual(await predict(flat, infer), entries);
    }
    return { entries, length };
  };
  return { measure, release };
};
