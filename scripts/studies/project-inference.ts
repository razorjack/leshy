import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { development } from "../race/corpus.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { contextProbes } from "./contexts.ts";
import { transferCases } from "./transfer.ts";
import { statusCases } from "./statuses.ts";
import { precisionCases } from "./precision.ts";
import { canonicalCases } from "./canonical.ts";
import { coverageDelta, type ControlledCase } from "./coverage-delta.ts";
import { projectNfc, projectionPlans } from "./projection.ts";
import { loadShipping } from "./shipping.ts";
import { loadWasm } from "./wasm-desktop.ts";

const cases = [
  ...development().filter((row) => row.format !== "regression"),
  ...contextProbes(),
  ...transferCases(),
  ...statusCases("explore"),
  ...precisionCases("explore"),
  ...canonicalCases("explore"),
].filter((row) => row.input !== row.input.normalize("NFC"));

const config = resolveConfig();
const evaluate = async (row: ControlledCase, entries: Prediction[]) => {
  const result = await scrub(row.input, {
    config,
    semantic: async () => restore(row.input, entries),
  });
  const metrics = report();
  score(metrics, row, result);
  if (metrics.counts.violations) throw new Error("Integrity failure in " + row.id);
  return {
    spans: result.replacements,
    unsafe: metrics.counts.unsafeDocuments,
    alarms: metrics.counts.falseAlarms,
  };
};

const totals = () => ({
  newAlarms: 0,
  clearedAlarms: 0,
  newUnsafe: 0,
  nowSafe: 0,
  lossDocuments: 0,
  lost: 0,
  gained: 0,
  damaged: 0,
  restored: 0,
});
const backend = process.argv[2];
if (backend !== "desktop" && backend !== "wasm") throw new Error("Expected desktop or wasm");
const wasm = backend === "wasm" ? await loadWasm() : undefined;
const infer = wasm?.infer ?? (await loadShipping(backend));
const counts: Record<string, ReturnType<typeof totals>> = {};
const predictions: string[] = [];
try {
  for (const row of cases) {
    const raw = await predict(row.input, infer);
    const normalized = await predict(row.input.normalize("NFC"), infer);
    if (!raw || !normalized) throw new Error("Missing inference in " + row.id);
    predictions.push(digest([raw, normalized]));
    const before = await evaluate(row, raw);
    for (const [name, entries] of Object.entries(
      projectionPlans(raw, projectNfc(row.input, normalized)),
    )) {
      const after = await evaluate(row, entries);
      const delta = coverageDelta(row, before.spans, after.spans);
      const group = (counts[name] ??= totals());
      if (after.alarms > before.alarms) group.newAlarms++;
      if (after.alarms < before.alarms) group.clearedAlarms++;
      if (after.unsafe > before.unsafe) group.newUnsafe++;
      if (after.unsafe < before.unsafe) group.nowSafe++;
      if (delta.lost) group.lossDocuments++;
      group.lost += delta.lost;
      group.gained += delta.gained;
      group.damaged += delta.damaged;
      group.restored += delta.restored;
    }
  }
} finally {
  await wasm?.release();
}
console.log(
  JSON.stringify(
    {
      backend,
      documents: cases.length,
      corpus: digest(cases),
      predictions: digest(predictions),
      counts,
    },
    null,
    2,
  ),
);
