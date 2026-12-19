import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { precisionCases, type PrecisionCase } from "./precision.ts";
import { loadDemo, loadShipping } from "./shipping.ts";
import { loadWasm } from "./wasm-desktop.ts";

const defaults = resolveConfig();

export const observe = async (row: Case, entries: Prediction[], config = defaults) => {
  const { input } = row;
  const result = await scrub(input, { config, semantic: async () => restore(input, entries) });
  const audit = report();
  score(audit, row, result);
  if (audit.counts.violations) throw new Error("Invalid output");
  return {
    spans: result.replacements,
    output: digest(result),
    unsafe: audit.counts.unsafeDocuments > 0,
  };
};

export const replayRuntime = async (backend: string) => {
  if (backend === "wasm") return loadWasm();
  if (backend === "desktop") return { infer: await loadShipping(backend), release: undefined };
  if (backend === "demo" || backend === "demo-wasm") return loadDemo(backend === "demo-wasm");
  throw new Error("Choose desktop, wasm, demo or demo-wasm");
};

type Replay = (input: string, index: number) => Promise<Prediction[] | null>;

export const runReplay = async (
  compare: (rows: PrecisionCase[], infer: Replay) => Promise<object>,
) => {
  const [backend, split, ...other] = process.argv.slice(2);
  if (!backend || (split !== "explore" && split !== "confirm") || other.length)
    throw new Error("Expected a backend and explore or confirm");
  const { infer, release } = await replayRuntime(backend);
  try {
    const study = await compare(precisionCases(split), (input) => predict(input, infer));
    console.log(JSON.stringify({ backend, split, ...study }, null, 2));
  } finally {
    await release?.();
  }
};
