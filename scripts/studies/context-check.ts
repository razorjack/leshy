/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { directory } from "../benchmark/v1/models.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { digest } from "../climb/score.ts";
import { contextCases } from "./context-panel.ts";
import { nymUnits } from "../climb/nym.ts";

const load = (path: string) => {
  const read = (name: string) => JSON.parse(readFileSync(path + "/" + name + ".json", "utf8"));
  return new Tokenizer(read("tokenizer"), read("tokenizer_config"));
};
const nym = load(directory("nym-small"));
const gliner = glinerTokenizer(load("public/models/gliner-x-small"), "mt5");
const splitter = new WordSplitter();
const counts = new Map<string, number>();
const size = (word: string) => {
  if (!counts.has(word)) counts.set(word, gliner.encode(word).length);
  return counts.get(word)!;
};
for (const phase of ["pilot", "transfer"] as const) {
  const rows = contextCases(phase);
  const seen = new Map<string, string>();
  const ranges = new Map<string, number[]>();
  for (const { id, input, format, gold } of rows) {
    const words = Array.from(splitter.split(input));
    const sizes = words.map(([word]) => size(word));
    const { ids, tokens } = nym.encode(input);
    const units = nymUnits(input, tokens);
    const length = format.split("-")[0]!;
    const lengths = ranges.get(length) ?? [];
    lengths.push(ids.length);
    ranges.set(length, lengths);
    const key = id.split("/").slice(0, 4).join("/") + "/" + length;
    const prefix = gold[0]?.start ?? 0;
    const position = key + "/" + format.split("-")[1];
    const checks = [
      [key, [words.length, sizes.reduce((a, b) => a + b, 0), ids.length, input.length]],
      [
        position,
        [
          prefix,
          words.findIndex(([, start]) => start >= prefix),
          units.find((u) => u.end > prefix)?.position,
        ],
      ],
    ] as const;
    for (const [label, values] of checks) {
      if (seen.has(label) && seen.get(label) !== values.join())
        throw Error(id + " " + seen.get(label) + " vs " + values.join());
      seen.set(label, values.join());
    }
  }
  console.log(phase, rows.length, digest(rows));
  for (const [length, ns] of ranges) console.log(length, Math.min(...ns), Math.max(...ns));
}
