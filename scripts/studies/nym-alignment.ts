/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymUnits } from "../climb/nym.ts";
import { digest } from "../climb/score.ts";

const cases = () => {
  const values = [
    "▁",
    "▁▁▁",
    "▁▂▃▄▅▆▇█",
    "x▁y",
    " ▁",
    "▁ ",
    "\ud800",
    "\udfff",
    "\udc00\ud801",
    "<0x41>",
    "<unk>",
    "<s>",
    "<bos>",
    "<eos>",
    "\r\n",
    "\u00a0",
    "\ufeff",
    "\u0000",
    "\t",
    "e\u0301",
    "🌲",
    "🧑🏽‍💻",
    "東京",
    "🤝",
    ...Array.from({ length: 1024 }, (_, i) => String.fromCodePoint((i * 524287) % 0x110000)),
  ];
  return [...new Set(values)].flatMap((value) => [
    value + " Zoë",
    "Zoë " + value,
    "🌳" + value + "Zoë",
    "owner=" + value + " Zoë\r\n",
    "label: Zoë " + value + " / done",
  ]);
};

const model = "nym-small";
await verifyWeights(model);
const read = (file: string) => JSON.parse(readFileSync(directory(model) + "/" + file, "utf8"));
const tokenizer = new Tokenizer(read("tokenizer.json"), read("tokenizer_config.json"));
const inputs = cases();
let failed = 0,
  shifted = 0;
for (const input of inputs) {
  const offset = input.indexOf("Zoë");
  try {
    const units = nymUnits(input, tokenizer.encode(input).tokens);
    if (
      ![0, 1, 2].every((i) =>
        units.some(({ start, end }) => start <= offset + i && offset + i < end),
      )
    )
      shifted++;
  } catch {
    failed++;
  }
}
console.log({ inputs: inputs.length, corpus: digest(inputs), failed, shifted });
if (failed || shifted) process.exitCode = 1;
