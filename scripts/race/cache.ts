import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import type { Case } from "../climb/data.ts";
import { verifyWeights } from "../climb/identity.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { nymSmall } from "../climb/predict.ts";
import { digest } from "../climb/score.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";
import type { Inference } from "../benchmark/v1/inference.ts";
import type { Model } from "./pipeline.ts";

export type Pair = Record<Model, { spans: Prediction[] | null; ms: number }>;
export type Sources = Record<Model, Inference>;
export const loadModels = async (threads?: number): Promise<Sources> => {
  const config = resolveConfig(userConfig);
  if (config.semantic.model !== "gliner-x-small") throw new Error("Desktop model changed");
  await verifyWeights("gliner-x-small");
  await verifyWeights("nym-small");
  const model = await loadGlinerNode(config.semantic.model, undefined, threads);
  return {
    gliner: (input) => detectSemantic(input, config.detectors, model, config.semantic.threshold),
    nym: await nymSmall(threads),
  };
};

const timed = async (input: string, infer: Inference) => {
  const start = performance.now();
  const spans = await predict(input, infer);
  return { spans, ms: performance.now() - start };
};

export const collect = async (cases: Case[], sources: Sources, check: () => void) => {
  const rows: Pair[] = [];
  for (const { input } of cases) {
    check();
    const gliner = await timed(input, sources.gliner);
    check();
    const nym = await timed(input, sources.nym);
    rows.push({ gliner, nym });
  }
  check();
  return rows;
};

export const fingerprint = (rows: Pair[]) =>
  digest(rows.map(({ gliner, nym }) => [gliner.spans, nym.spans]));

export const cacheKey = (protocol: string, cases: Case[], rows: Pair[]) => {
  if (!Array.isArray(rows) || rows.length !== cases.length)
    throw new Error("Incomplete prediction cache");
  return digest([protocol, cases, rows]);
};
