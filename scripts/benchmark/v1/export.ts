import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { corpus, type Example } from "../corpus.ts";
import { counts, record, report } from "../score.ts";
import { debugCorpus } from "./debug.ts";
import { backends } from "./models.ts";

type Range = [number, number, string];
type Track = "pipeline" | "alone" | "legacy";
type Row = { id: string } & Partial<Record<Track, Range[]>>;
type Result = Record<Track, ReturnType<typeof report>> & {
  id: string;
  hashes: Record<string, string>;
  runtime: Record<string, number>;
  audit: Record<string, number>;
  trials: { floor: number; f2: number; excess: number; exposed: number }[];
};

const fresh = debugCorpus();
const original = corpus("test");
const examples = [...fresh, ...original];
const digest = (data: Example[]) => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const hashes = {
  fresh: digest(fresh),
  original: digest(original),
  calibration: digest(corpus("calibration")),
};
const raw = examples.map((example, index) => ({
  split: index < fresh.length ? "fresh" : "original",
  ...example,
  models: {} as Record<string, Omit<Row, "id">>,
}));
const scores = [["model", "group", "subset", ...Object.keys(counts()), "track"]];
const runtime: string[][] = [];
const calibration = [["model", "floor", "exposed", "excess", "f2"]];

const replay = (rows: Row[], track: Track) => {
  const summary = report();
  const data = track === "legacy" ? original : fresh;
  const offset = track === "legacy" ? fresh.length : 0;
  for (const [index, example] of data.entries()) {
    const ranges = rows[offset + index]![track]!;
    record(
      summary,
      example,
      ranges.map(([start, end, type]) => ({ start, end, type })),
    );
  }
  return summary;
};

const append = (id: string, track: Track, summary: ReturnType<typeof report>) => {
  const { overall, ...groups } = summary;
  for (const [group, subsets] of Object.entries({ overall: { all: overall }, ...groups })) {
    for (const [subset, score] of Object.entries(subsets)) {
      scores.push([id, group, subset, ...Object.values(score).map(String), track]);
    }
  }
};

for (const id of ["rules", ...Object.keys(backends)]) {
  const path = ".benchmark/v1/" + id;
  const result = JSON.parse(readFileSync(path + ".json", "utf8")) as Result;
  assert.equal(result.id, id);
  assert.deepEqual(result.hashes, hashes);
  const lines = gunzipSync(readFileSync(path + ".jsonl.gz"))
    .toString()
    .trim()
    .split("\n");
  const rows = lines.map((line) => JSON.parse(line) as Row);
  assert.equal(rows.length, raw.length);
  for (const [index, { id: exampleId, ...tracks }] of rows.entries()) {
    assert.equal(exampleId, raw[index]!.id);
    raw[index]!.models[id] = tracks;
  }
  for (const track of ["legacy", "pipeline", "alone"] as const) {
    const summary = replay(rows, track);
    assert.deepEqual(summary, result[track]);
    if (id !== "rules" || track !== "alone") append(id, track, summary);
  }
  const metrics = { model: id, floor: result.trials[0]!.floor, ...result.runtime, ...result.audit };
  if (!runtime.length) runtime.push(Object.keys(metrics));
  runtime.push(Object.values(metrics).map(String));
  for (const { floor, exposed, excess, f2 } of result.trials)
    calibration.push([id, ...[floor, exposed, excess, f2].map(String)]);
}

const output = ".benchmark/v1/";
for (const [file, rows] of Object.entries({ scores, runtime, calibration })) {
  writeFileSync(output + file + ".csv", rows.map((row) => row.join(",")).join("\n") + "\n");
}
writeFileSync(
  output + "predictions.jsonl.gz",
  gzipSync(raw.map((row) => JSON.stringify(row)).join("\n") + "\n"),
);
console.log(hashes);
