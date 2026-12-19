/// <reference types="node" />
import { digest } from "../climb/score.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { tickets, type Ticket } from "./ticket-scope.ts";
import { mask } from "./ticket-score.ts";
import { ticketResult } from "./ticket-study.ts";

const arms = [
  "label",
  "score",
  "range",
  "label+score",
  "label+range",
  "score+range",
  "label+score+range",
] as const;
type Arm = (typeof arms)[number];
type Point = { row: Ticket; entries: Prediction[] };

const touching = ({ row, entries }: Point) =>
  entries.filter((entry) => entry.start < row.target.end && row.target.start < entry.end);
const decide = async ({ row, entries }: Point) =>
  mask(row.target, (await ticketResult(row, entries)).whole);

const transfer = (source: Point, destination: Point) => {
  const delta = destination.row.target.start - source.row.target.start;
  return touching(source).map((entry) => {
    const start = entry.start + delta,
      end = entry.end + delta;
    if (
      start < 0 ||
      end > destination.row.input.length ||
      destination.row.input.slice(start, end) !== source.row.input.slice(entry.start, entry.end)
    )
      throw Error("Different source text in " + destination.row.id);
    return { ...entry, start, end };
  });
};

// Hold all other decoded predictions and their order fixed. A missing
// prediction has neither a confidence nor a type to substitute.
const substitute = async (source: Point, destination: Point) => {
  const from = transfer(source, destination);
  const to = touching(destination);
  const masks: Partial<Record<Arm | "complete", string>> = {};
  if (from.length === 1 && to.length === 1) {
    const first = from[0]!,
      original = to[0]!;
    for (const arm of arms) {
      const edit = { ...original };
      if (arm.includes("score")) edit.score = first.score;
      if (arm.includes("label")) {
        edit.type = first.type;
        edit.detector = first.detector;
      }
      if (arm.includes("range")) {
        edit.start = first.start;
        edit.end = first.end;
      }
      masks[arm] = await decide({
        row: destination.row,
        entries: destination.entries.map((entry) => (entry === original ? edit : entry)),
      });
    }
    masks.complete = masks["label+score+range"]!;
  } else {
    const entries = destination.entries.filter((entry) => !to.includes(entry));
    const next = entries.findIndex((entry) => entry.start >= destination.row.target.end);
    entries.splice(next < 0 ? entries.length : next, 0, ...from);
    masks.complete = await decide({ row: destination.row, entries });
  }
  return masks;
};

export const intervene = async (a: Point, b: Point) => {
  if (!a.row.matched || a.row.id.replace(/\/match$/, "/other") !== b.row.id)
    throw Error("Mismatched declarations");
  const matched = await decide(a),
    other = await decide(b);
  if (!matched.split("").some((bit, i) => bit === "0" && other[i] === "1")) return;
  return {
    id: a.row.id,
    matched,
    other,
    matchedHits: touching(a).length,
    otherHits: touching(b).length,
    intoMatched: await substitute(b, a),
    intoOther: await substitute(a, b),
  };
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;
export const interventionStudy = async (rows: Ticket[], infer: Infer) => {
  const losses = [];
  const hashes: string[] = [];
  const measure = async (row: Ticket) => {
    const entries = await infer(row.input, hashes.length);
    if (!entries) throw Error("Missing inference " + row.id);
    hashes.push(digest(entries));
    return { row, entries };
  };
  for (let i = 0; i < rows.length; i += 2) {
    const row = rows[i]!,
      other = rows[i + 1];
    if (row.role !== "reference" || !other) throw Error("Expected paired dialogue");
    const result = await intervene(await measure(row), await measure(other));
    if (result) losses.push(result);
  }
  return { corpus: digest(rows), predictions: digest(hashes), pairs: rows.length / 2, losses };
};

if (import.meta.main) {
  const [backend, ...extra] = process.argv.slice(2);
  if ((backend !== "wasm" && backend !== "demo-wasm") || extra.length)
    throw Error("Expected wasm or demo-wasm");
  const rows = tickets().filter((row) => row.role === "reference");
  const { infer, release } = await replayRuntime(backend);
  try {
    const study = await interventionStudy(rows, (input) => predict(input, infer));
    console.log(JSON.stringify({ backend, ...study }, null, 2));
  } finally {
    await release?.();
  }
}
