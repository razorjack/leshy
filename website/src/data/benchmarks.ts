import scores from "../../../docs/evaluation/v1/scores.csv?raw";
import runtime from "../../../docs/evaluation/v1/runtime.csv?raw";

const names: Record<string, string> = {
  "gliner-x-small": "GLiNER X-Small",
  "gliner-multi-pii": "GLiNER Multi PII",
  "pii-nano": "Newmean Nano",
  "pii-small": "Newmean Small",
  "pii-medium": "Newmean Medium",
  "pii-large": "Newmean Large",
  baltic: "BalticML",
  nym: "Nym Base",
  "nym-small": "Nym Small",
  privacy: "OpenAI Privacy Filter",
  multilang: "Multilang PII NER",
  rules: "Rules only",
};

const read = (csv: string) => {
  const [header, ...lines] = csv.trim().split("\n");
  const columns = header!.split(",");
  return lines.map((line) => {
    const cells = line.split(",");
    const cell = (key: string) => {
      const value = cells[columns.indexOf(key)];
      if (!value) throw new Error("Missing benchmark field " + key);
      return value;
    };
    const number = (key: string) => {
      const value = Number(cell(key));
      if (!Number.isFinite(value)) throw new Error("Invalid benchmark field " + key);
      return value;
    };
    return { cell, number };
  });
};
const timings = new Map(read(runtime).map(({ cell, number }) => [cell("model"), number]));
export const results = read(scores).map(({ cell, number }) => {
  const model = cell("model");
  const metric = timings.get(model)!;
  const name = names[model];
  if (!name || !metric) throw new Error("Missing model " + model);
  const full = number("full");
  const partial = number("partial");
  const missed = number("missed");
  const total = full + partial + missed;
  const entity = cell("group") === "entity";
  return {
    model,
    name,
    track: cell("track"),
    group: cell("group"),
    subset: cell("subset"),
    total,
    full,
    partial,
    missed,
    coverage: total ? (100 * full) / total : null,
    exposed: number("exposed"),
    excess: entity ? null : number("excess"),
    alarms: number("negatives") ? number("falseAlarms") : null,
    negatives: number("negatives"),
    documents: number("documents"),
    mb: metric("bytes") / 1e6,
    median: metric("medianMs"),
    p95: metric("p95Ms"),
    peak: metric("peakKiB") / 1024,
  };
});
type Result = (typeof results)[number];
export const select = (track: string, subset = "all") =>
  results.filter((row) => row.track === track && row.subset === subset);
export const overall = select("pipeline").sort((a, b) => b.full - a.full);
export const columns = {
  coverage: "Full",
  partial: "Partial",
  missed: "Missed",
  exposed: "Exposed",
  excess: "Excess",
  alarms: "False alarms",
  mb: "MB",
  median: "Median ms",
  p95: "p95 ms",
  peak: "Peak MiB",
};
export type Column = keyof typeof columns;
export const keys = Object.keys(columns) as Column[];
export const format = (row: Result, key: Column) => {
  const value = row[key];
  if (value === null) return "–";
  if (key === "coverage") return value.toFixed(1) + "%";
  if (key === "mb") return value.toFixed(1);
  if (key === "median" || key === "p95") return value.toFixed(2);
  return Math.round(value).toLocaleString("en-US");
};
