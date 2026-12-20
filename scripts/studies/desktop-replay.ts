/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { policy } from "../climb/target.ts";
import { loadModels } from "../race/cache.ts";
import { candidate as glinerTrack } from "../race/tracks/gliner.ts";
import { candidate as nymTrack } from "../race/tracks/nym.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";

type Pair = [Prediction[] | null, Prediction[] | null];
const batchSize = 64;

const save = (file: string, value: unknown) =>
  writeFileSync(file, JSON.stringify(value), { flag: "wx" });

const load = (file: string, batch: Case[]): Pair[] => {
  const block = JSON.parse(readFileSync(file, "utf8"));
  if (
    block.corpus !== digest(batch) ||
    block.hash !== digest(block.pred) ||
    block.pred.length !== batch.length
  )
    throw Error("Invalid batch: " + file);
  return block.pred;
};

const collect = async (directory: string, rows: Case[]) => {
  const models = await loadModels();
  mkdirSync(directory, { recursive: true });
  for (let i = 0; i < rows.length; i += batchSize) {
    const file = join(directory, i + ".json");
    const batch = rows.slice(i, i + batchSize);
    if (existsSync(file)) {
      load(file, batch);
      continue;
    }
    const pred: Pair[] = [];
    for (const { input } of batch)
      pred.push([await predict(input, models.gliner), await predict(input, models.nym)]);
    save(file, { corpus: digest(batch), pred, hash: digest(pred) });
  }
};

const gliner = resolveConfig(userConfig);
const original = policy("nym-small");
const tracks = {
  "gliner-tuned": glinerTrack.build(glinerTrack.defaults),
  nym: nymTrack.build(nymTrack.defaults),
};
const pipelines = ["gliner", "gliner-tuned", "original", "nym"] as const;
type Pipeline = (typeof pipelines)[number];
const source = (pipeline: Pipeline) =>
  pipeline === "gliner" || pipeline === "gliner-tuned" ? 0 : 1;

const observe = async (row: Case, pair: Pair, pipeline: Pipeline) => {
  const data = pair[source(pipeline)];
  if (!data) return null;
  const { input } = row;
  const spans = restore(input, data);
  const target = { gliner: { config: gliner }, original, ...tracks }[pipeline];
  const semantic = async () => {
    if (pipeline === "gliner") return spans;
    if (pipeline === "original") return original.filter(spans);
    return tracks[pipeline].select(input, (model) => {
      if (model !== (source(pipeline) === 0 ? "gliner" : "nym")) throw Error("Wrong model");
      return spans;
    });
  };
  return desktopOutcome(row, await scrub(input, { config: target.config, semantic }));
};

const replay = async (directory: string, suite: string, rows: Case[], pipeline: Pipeline) => {
  const records = [];
  const predictions: string[] = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const entries = load(join(directory, i + ".json"), batch);
    for (const [j, row] of batch.entries()) {
      const pair = entries[j]!;
      predictions.push(digest(pair[source(pipeline)]));
      records.push(await observe(row, pair, pipeline));
    }
  }
  return {
    suite,
    model: pipeline,
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(records.map((record) => record?.output ?? digest(null))),
    records,
  };
};

export const pairedBatches = function* (directory: string, rows: Case[]) {
  for (let i = 0; i < rows.length; i += batchSize)
    yield* load(join(directory, i + ".json"), rows.slice(i, i + batchSize));
};

if (import.meta.main) {
  const [directory, suite, action, destination] = process.argv.slice(2);
  if (!directory || !suite) throw Error("Expected cache directory and suite");
  const rows = desktopCases(suite);
  if (action === "collect") await collect(directory, rows);
  else {
    const pipeline = pipelines.find((name) => action === name);
    if (!pipeline || !destination)
      throw Error("Expected one of " + pipelines.join(", ") + " and output file");
    save(destination, await replay(directory, suite, rows, pipeline));
  }
}
