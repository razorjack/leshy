import { backends, type Backend } from "../../../scripts/benchmark/v1/models.ts";
import sizes from "../../../docs/evaluation/v1/runtime.csv?raw";
import transitions from "../../../docs/evaluation/v2/transitions.csv?raw";
import scores from "../../../docs/evaluation/v2/scores.csv?raw";
import native from "../../../docs/evaluation/v2/timing-native.csv?raw";
import worker from "../../../docs/evaluation/v2/timing-workers.csv?raw";
import edits from "../../../docs/evaluation/v2/timing-edits.csv?raw";
import { names, read } from "./benchmark-csv.ts";

const assets = read(sizes);
const nativeRuns = read(native);
const workerRuns = read(worker);
const revisions = read(edits);

const both = (rows: ReturnType<typeof read>, n: number) => {
  const passes = ["a", "b"].map((pass) => {
    const matches = rows.filter(({ cell }) => cell("pass") === pass);
    if (matches.length !== 1 || matches[0]!.number("n") !== n)
      throw Error("Unexpected timing sample");
    return matches[0]!.number;
  });
  return (key: string, digits = 0, divisor = 1) =>
    passes.map((number) => (number(key) / divisor).toFixed(digits)).join(" / ");
};

export const workerTime = (model: string, suite: string) => {
  const rows = workerRuns.filter(({ cell }) => cell("model") === model && cell("suite") === suite);
  return both(rows, suite === "edits" ? 576 : 192);
};
export const editTime = (model: string, stage: string) => {
  const rows = revisions.filter(({ cell }) => cell("model") === model && cell("stage") === stage);
  return both(rows, stage === "revisions" ? 480 : 96);
};

export const samples = {
  person: ["People", 65],
  org: ["Organizations", 44],
  address: ["Addresses", 30],
  en: ["English", 59],
  de: ["German", 41],
  pl: ["Polish", 39],
} as const;

const slices = read(transitions).filter(
  ({ cell }) => cell("view") === "plain" && ["role", "locale"].includes(cell("group")),
);
const outcomes = (number: ReturnType<typeof read>[number]["number"], total: number) => {
  const stage = (full: number, partial: number, missed: number, exposed: number) => {
    if (full + partial + missed !== total || exposed < 0) throw Error("Unexpected coverage totals");
    return { coverage: (100 * full) / total, full, partial, missed, exposed, total };
  };
  return {
    final: stage(number("full"), number("partial"), number("whole"), number("exposed")),
    raw: stage(
      number("rawFull"),
      number("rawPartial"),
      number("rawWhole"),
      number("exposed") + number("gained") - number("lost"),
    ),
  };
};

// The published breakdowns use every completed pair. Only ten models completed all 96.
const breakdown = (id: string) => {
  const entries: Record<string, ReturnType<typeof outcomes>> = {};
  if (id === "privacy") return entries;
  for (const [sample, [, total]] of Object.entries(samples)) {
    const row = slices.find(({ cell }) => cell("track") === id && cell("value") === sample);
    if (!row || row.number("mentions") !== total)
      throw Error("Incomplete slice " + id + "/" + sample);
    entries[sample] = outcomes(row.number, total);
  }
  return entries;
};

export const models = read(scores)
  .filter(
    ({ cell }) =>
      cell("view") === "plain" &&
      cell("support") === "common" &&
      !cell("track").startsWith("wasm-"),
  )
  .map(({ cell, number }) => {
    const id = cell("track");
    const name = names[id];
    const asset = assets.find((row) => row.cell("model") === id);
    if (!asset || !name || number("controls") !== 94 || number("technical") !== 148)
      throw Error("Invalid adapter " + id);
    const model = backends[id as Backend];
    const url = model ? "https://huggingface.co/" + model.repo + "/tree/" + model.revision : null;
    const runs = nativeRuns.filter((row) => row.cell("model") === id);
    const time = both(runs, 188);
    const median = runs.reduce((sum, row) => sum + row.number("medianMs"), 0) / runs.length;
    const peak = Math.max(...runs.map((row) => row.number("peakKiB"))) / 1024;
    return {
      id,
      name,
      url,
      time,
      median,
      peak,
      mb: asset.number("bytes") / 1e6,
      alarms: { raw: number("rawAlarms"), final: number("alarms") },
      damaged: number("damaged"),
      all: outcomes(number, 136),
      slices: breakdown(id),
    };
  })
  .sort((a, b) => b.all.final.full - a.all.final.full);
if (models.length !== 12 || new Set(models.map((m) => m.id)).size !== 12)
  throw Error("Expected eleven models and rules");
export type Comparison = (typeof models)[number];
