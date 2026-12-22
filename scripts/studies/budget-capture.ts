/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import { directory } from "../benchmark/v1/models.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymInference } from "../climb/nym.ts";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";
import { desktopIncidents } from "./desktop-incidents.ts";
import { remoteCases } from "./remote-cases.ts";
import { loadWasm } from "./wasm-desktop.ts";

export const budgetCases = () => {
  const layouts = new Map<string, number>();
  const cases = desktopIncidents().filter((row) => ["plain", "ansi"].includes(row.format));
  return cases.flatMap((row) => {
    const [layout, group] = row.id.split("/");
    assert(layout && group);
    if (!layouts.has(layout)) layouts.set(layout, layouts.size);
    const base = { ...row, layout: layouts.get(layout)!, group: Number(group) };
    if (row.format === "ansi") return [{ ...base, format: "target" }];
    const prefix = "\x1b[36m";
    const block = {
      ...base,
      id: row.id.replace(/plain$/, "block"),
      format: "block",
      input: prefix + row.input + "\x1b[0m",
      gold: row.gold.map((mark) => ({
        ...mark,
        start: mark.start + prefix.length,
        end: mark.end + prefix.length,
      })),
    };
    return [base, block];
  });
};

export const loadNym = async (onInput?: (shape: number[], ids: number[]) => void) => {
  await verifyWeights("nym-small");
  const dir = directory("nym-small") + "/";
  const json = (file: string) => JSON.parse(readFileSync(dir + file + ".json", "utf8"));
  const tokenizer = new Tokenizer(json("tokenizer"), json("tokenizer_config"));
  ort.env.wasm.numThreads = 6;
  const session = await ort.InferenceSession.create(readFileSync(dir + "model_int8.onnx"), {
    executionProviders: ["wasm"],
  });
  const tensor = (ids: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
  const infer = nymInference(
    tokenizer,
    Object.values<string>(json("config").id2label),
    async (ids) => {
      onInput?.([1, ids.length], ids);
      const out = await session.run({
        input_ids: tensor(ids),
        attention_mask: tensor(ids.map(() => 1)),
      });
      return out.logits?.data;
    },
  );
  return { infer, release: () => session.release() };
};

export interface BudgetPredictions {
  original: Prediction[];
  aligned: Prediction[];
  nym: Prediction[];
  windows: string;
}

export const capture = async (rows: { input: string; id: string }[]) => {
  const gliner = await loadPaired();
  const nym = await loadNym();
  const data: BudgetPredictions[] = [];
  try {
    for (const row of rows) {
      const { original, aligned, windows } = await gliner.pair(row.input);
      const proposals = await predict(row.input, nym.infer);
      assert(proposals, row.id);
      data.push({ original, aligned, nym: proposals, windows: digest(windows) });
    }
    return { corpus: digest(rows), data };
  } finally {
    await nym.release();
    await gliner.release();
  }
};

const collisions = async (suite: string) => {
  const rows = remoteCases();
  const load = async () => {
    if (suite === "nym") return loadNym();
    if (suite === "demo") return (await import("./shipping.ts")).loadDemo(true);
    return loadWasm();
  };
  const runtime = await load();
  const data: Prediction[][] = [];
  try {
    for (const row of rows) {
      const entries = await predict(row.input, runtime.infer);
      assert(entries, row.id);
      data.push(entries);
    }
    return { corpus: digest(rows), data, suite };
  } finally {
    await runtime.release();
  }
};

if (import.meta.main) {
  const [suite, file] = process.argv.slice(2);
  assert(file && suite && ["budget", "collisions", "nym", "demo"].includes(suite));
  const batch = suite === "budget" ? await capture(budgetCases()) : await collisions(suite);
  const hash = digest(batch.data);
  writeFileSync(file, JSON.stringify({ ...batch, hash }), { flag: "wx" });
  console.log(suite, batch.data.length, batch.corpus, hash);
}
