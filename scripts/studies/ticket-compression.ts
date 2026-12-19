/// <reference types="node" />
import { digest } from "../climb/score.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { tickets, type Ticket } from "./ticket-scope.ts";
import { mask, differences, compare } from "./ticket-score.ts";
import { ticketResult } from "./ticket-study.ts";
import { uncondensedRuntime } from "./ticket-windows.ts";

const totals = () => ({
  pairs: 0,
  fullRaw: 0,
  compactRaw: 0,
  bothRaw: 0,
  fullResolved: 0,
  compactResolved: 0,
  bothResolved: 0,
  raw: differences(),
  resolved: differences(),
  declarations: differences(),
});
type Totals = ReturnType<typeof totals>;
const outcome = async (row: Ticket, entries: Prediction[]) => {
  const { whole } = await ticketResult(row, entries);
  return {
    raw: mask(row.target, entries),
    resolved: mask(row.target, whole),
    declarations: mask(row.declaration, whole) + (row.local ? mask(row.local, whole) : ""),
  };
};
type Masks = Awaited<ReturnType<typeof outcome>>;
type Reading = { full: Masks; compact: Masks; length: number };

export const compressionCounts = (group: Totals, a: Reading, b: Reading) => {
  group.pairs++;
  if (a.full.raw !== b.full.raw) group.fullRaw++;
  if (a.compact.raw !== b.compact.raw) group.compactRaw++;
  if (a.full.raw !== b.full.raw && a.compact.raw !== b.compact.raw) group.bothRaw++;
  if (a.full.resolved !== b.full.resolved) group.fullResolved++;
  if (a.compact.resolved !== b.compact.resolved) group.compactResolved++;
  if (a.full.resolved !== b.full.resolved && a.compact.resolved !== b.compact.resolved)
    group.bothResolved++;
  for (const { full, compact } of [a, b]) {
    compare(group.raw, full.raw, compact.raw);
    compare(group.resolved, full.resolved, compact.resolved);
    compare(group.declarations, full.declarations, compact.declarations);
  }
};

type Infer = (
  input: string,
  index: number,
) => Promise<{ full: Prediction[]; compact: Prediction[]; length: number }>;

export const compressionStudy = async (rows: Ticket[], infer: Infer) => {
  const groups: Record<string, Totals> = {};
  const predictions: string[] = [],
    decisions: string[] = [];
  const measure = async (row: Ticket) => {
    const pair = await infer(row.input, predictions.length);
    if (!Number.isSafeInteger(pair.length) || pair.length <= 0) throw Error("Missing token count");
    const result = {
      full: await outcome(row, pair.full),
      compact: await outcome(row, pair.compact),
      length: pair.length,
    };
    predictions.push(digest(pair));
    decisions.push(digest(result));
    return result;
  };
  for (let i = 0; i < rows.length; i += 2) {
    const row = rows[i]!,
      other = rows[i + 1];
    if (row.gap !== "long" || !row.matched || row.id.replace(/\/match$/, "/other") !== other?.id)
      throw Error("Expected paired long tickets");
    const a = await measure(row),
      b = await measure(other);
    const order = row.first ? "before" : "after";
    const length = a.length === b.length ? "equal" : "unequal";
    for (const key of [
      "all",
      order,
      order + "/" + length,
      order + "/" + length + "/" + row.role,
      "role/" + row.role,
      "layout/" + row.layout,
    ]) {
      const group = (groups[key] ??= totals());
      compressionCounts(group, a, b);
    }
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    decisions: digest(decisions),
    groups,
  };
};

if (import.meta.main) {
  const [backend, ...extra] = process.argv.slice(2);
  if ((backend !== "wasm" && backend !== "demo-wasm") || extra.length)
    throw Error("Expected wasm or demo-wasm");
  const rows = tickets().filter((row) => row.gap === "long");
  const normal = await replayRuntime(backend);
  try {
    const uncondensed = await uncondensedRuntime(backend);
    try {
      const study = await compressionStudy(rows, async (input, i) => {
        const { entries, length } = await uncondensed.measure(input, i);
        const compact = await predict(input, normal.infer);
        if (!compact) throw Error("Missing compact inference at " + i);
        return { full: entries, compact, length };
      });
      console.log(JSON.stringify({ backend, ...study }, null, 2));
    } finally {
      await uncondensed.release();
    }
  } finally {
    await normal.release?.();
  }
}
