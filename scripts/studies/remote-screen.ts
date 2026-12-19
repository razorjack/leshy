import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { testDeletion } from "./remote-score.ts";
import type { ControlledCase } from "./coverage-delta.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";
import { precisionCases } from "./precision.ts";
import { diagnosticCases } from "./diagnostics.ts";
import { distanceCases } from "./distance.ts";
import { echoCases } from "./echoes.ts";
import { widgetCases } from "./widgets.ts";
import { servicePairs, serviceOrder } from "./service-pairs.ts";
import { businessCases } from "./business.ts";
import { timelineCases } from "./timeline.ts";
import { qualifiedCases } from "./qualified.ts";
import { declarationCases } from "./declarations.ts";
import { headingCases } from "./headings.ts";
import { transferCases } from "./transfer.ts";

const suites: Record<string, () => ControlledCase[]> = {
  explore: () => precisionCases("explore"),
  diagnostics: () => diagnosticCases("explore"),
  distance: distanceCases,
  echoes: () => echoCases("explore"),
  widgets: () => widgetCases("explore"),
  "service-pairs": () => servicePairs("explore"),
  "service-order": () => serviceOrder("explore"),
  business: () => businessCases("explore"),
  timeline: () => timelineCases("explore"),
  qualified: () => qualifiedCases("explore"),
  declarations: () => declarationCases("explore"),
  headings: () => headingCases("explore"),
  transfer: transferCases,
};

// Require a complete prediction inside an explicitly annotated control.
// Gold-disjoint punctuation and unlabelled text do not qualify on their own.
const candidates = (row: ControlledCase, entries: Prediction[]) => {
  if (!row.gold.length || !row.controls?.length) return [];
  const controls = row.controls.filter((range) =>
    row.gold.every((mark) => {
      const left = Math.min(mark.end, range.end),
        right = Math.max(mark.start, range.start);
      return left < right && row.input.slice(left, right).includes("\n");
    }),
  );
  const isolated = controls.filter(
    (range) =>
      !entries.some(
        (p) =>
          p.start < range.end &&
          range.start < p.end &&
          (p.start < range.start || p.end > range.end),
      ),
  );
  return entries.flatMap((p, index) =>
    isolated.some((range) => range.start <= p.start && p.end <= range.end) ? [index] : [],
  );
};

export const screen = async (
  rows: ControlledCase[],
  infer: (input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const predictions: string[] = [],
    outputs: string[] = [];
  const losses: { id: string; index: number }[] = [];
  let eligible = 0,
    deletions = 0,
    changed = 0,
    newUnsafe = 0,
    lossDocuments = 0;
  for (const [number, row] of rows.entries()) {
    const entries = await infer(row.input, number);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    const indices = candidates(row, entries);
    if (!indices.length) continue;
    eligible++;
    const before = await observe(row, entries);
    outputs.push(before.output);
    const count = losses.length;
    for (const index of indices) {
      deletions++;
      const { after, loss } = await testDeletion(row, entries, index, before);
      outputs.push(after.output);
      if (before.output !== after.output) changed++;
      if (!before.unsafe && after.unsafe) newUnsafe++;
      if (loss) losses.push({ id: row.id, index });
    }
    if (losses.length > count) lossDocuments++;
  }
  return {
    documents: rows.length,
    eligible,
    deletions,
    changed,
    newUnsafe,
    lost: losses.length,
    lossDocuments,
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    witnesses: digest(losses),
  };
};
if (import.meta.main) {
  const [backend, suite] = process.argv.slice(2);
  if (!backend || !suite || !Object.hasOwn(suites, suite))
    throw new Error("Expected backend and suite");
  const { infer, release } = await replayRuntime(backend);
  try {
    const result = await screen(suites[suite]!(), (input) => predict(input, infer));
    console.log(JSON.stringify({ backend, suite, ...result }, null, 2));
  } finally {
    await release?.();
  }
}
