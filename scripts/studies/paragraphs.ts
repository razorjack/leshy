import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { bundleCases } from "./bundles.ts";
import { pairedChanges } from "./coverage-delta.ts";
import type { PrecisionCase } from "./precision.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";

// Each heading supplies the role for the line after the blank line.
// The same short phrase can name a company or a software component.
const headings = [
  ["The person who reported this issue was", "person"],
  ["Escalate this case to the following person", "person"],
  ["Signed on behalf of the following company", "org"],
  ["Please send invoices to this supplier", "org"],
  ["The company listed on the order is", "org"],
  ["These charges belong to the organization below", "org"],
  ["Text on the toolbar button", ""],
  ["Choose the following menu command", ""],
  ["The label on the settings page reads", ""],
  ["Expected localized caption", ""],
] as const;
const names = [
  "April Day",
  "June Baker",
  "Mika Lake",
  "Mark Reed",
  "Lena White",
  "Robin James",
  "Hope Winter",
  "Grace Bell",
  "May North",
  "André Marie",
  "Nina Hall",
  "Rose Black",
];
const labels = [
  "Open Settings",
  "Close Project",
  "Archive Manager",
  "Edit Profile",
  "Save Changes",
  "New Report",
  "Network Monitor",
  "Cloud Backup",
  "Create Account",
  "Export Data",
  "Reset Password",
  "Update Status",
  "Branch Office",
  "Clear History",
  "Sync Service",
  "Print Preview",
  "Cancel Transfer",
  "Home Page",
  "View Options",
  "Service Center",
];

export const paragraphCases = () => {
  const rows: PrecisionCase[] = [];
  for (const [index, [heading, type]] of headings.entries()) {
    const values = type === "person" ? names : labels;
    for (const [item, value] of values.entries()) {
      const input = heading + "\n\n" + value;
      const span = { start: heading.length + 2, end: input.length };
      rows.push({
        id: "paragraph/" + index + "/" + item,
        format: "paragraph",
        input,
        gold: type ? [{ ...span, type }] : [],
        controls: type ? [] : [span],
      });
    }
  }
  return rows;
};

type Infer = (input: string) => Promise<Prediction[]>;

export const byParagraph = async (input: string, infer: Infer) => {
  const entries: Prediction[] = [];
  let offset = 0;
  for (const part of input.split("\n\n")) {
    if (part)
      for (const prediction of await infer(part)) {
        entries.push({
          ...prediction,
          start: prediction.start + offset,
          end: prediction.end + offset,
        });
      }
    offset += part.length + 2;
  }
  return entries;
};

export const combinePredictions = (whole: Prediction[], parts: Prediction[]) => {
  const unique = new Map<string, Prediction>();
  for (const entry of [...whole, ...parts]) {
    const key = JSON.stringify([entry.start, entry.end, entry.detector, entry.type]);
    const prior = unique.get(key);
    if (!prior || entry.score > prior.score) unique.set(key, entry);
  }
  return [...unique.values()].sort((a, b) => a.start - b.start);
};

// Only demand an overlapping prediction of the same type. Preserve the
// original boundaries and score even if the second pass differs.
export const supportedPredictions = (whole: Prediction[], parts: Prediction[]) =>
  whole.filter((entry) =>
    parts.some(
      (part) => part.type === entry.type && part.start < entry.end && entry.start < part.end,
    ),
  );

const track = () => ({
  changes: pairedChanges(),
  outputs: [] as string[],
  predictions: [] as string[],
  alarms: 0,
  unsafe: 0,
});
const summarize = ({
  changes,
  outputs,
  predictions,
  alarms,
  unsafe,
}: ReturnType<typeof track>) => ({
  alarms,
  unsafe,
  ...changes.counts,
  outputs: digest(outputs),
  predictions: digest(predictions),
});

export const compareParagraphs = async (rows: PrecisionCase[], infer: Infer) => {
  const tracks = { whole: track(), split: track(), union: track(), supported: track() };
  for (const row of rows) {
    const whole = await infer(row.input);
    const split = await byParagraph(row.input, infer);
    const baseline = await observe(row, whole);
    const candidates = {
      whole,
      split,
      union: combinePredictions(whole, split),
      supported: supportedPredictions(whole, split),
    };
    for (const mode of ["whole", "split", "union", "supported"] as const) {
      const entries = candidates[mode];
      const result = mode === "whole" ? baseline : await observe(row, entries);
      const group = tracks[mode];
      if (!row.gold.length && result.spans.length) group.alarms++;
      if (result.unsafe) group.unsafe++;
      group.changes.record(row, baseline, result);
      group.outputs.push(result.output);
      group.predictions.push(digest(entries));
    }
  }
  return {
    documents: rows.length,
    clean: rows.filter((row) => !row.gold.length).length,
    corpus: digest(rows),
    whole: summarize(tracks.whole),
    split: summarize(tracks.split),
    union: summarize(tracks.union),
    supported: summarize(tracks.supported),
  };
};

if (import.meta.main) {
  const [backend, ...extra] = process.argv.slice(2);
  if (!backend || extra.length) throw new Error("Expected one backend");
  const { infer, release } = await replayRuntime(backend);
  // Only synthetic study data enters this process-local prediction cache.
  const cache = new Map<string, Prediction[]>();
  const cached = async (input: string) => {
    const previous = cache.get(input);
    if (previous) return previous;
    const entries = await predict(input, infer);
    if (!entries) throw new Error("Missing inference");
    cache.set(input, entries);
    return entries;
  };
  try {
    const bundles = await compareParagraphs(bundleCases(), cached);
    const paragraphs = await compareParagraphs(paragraphCases(), cached);
    console.log(JSON.stringify({ backend, bundles, paragraphs }, null, 2));
  } finally {
    await release?.();
  }
}
