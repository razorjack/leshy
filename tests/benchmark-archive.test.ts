import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { corpus, type Example } from "../scripts/benchmark/corpus.ts";
import { debugCorpus } from "../scripts/benchmark/v1/debug.ts";
import { backends } from "../scripts/benchmark/v1/models.ts";
import { record, report } from "../scripts/benchmark/score.ts";

type Archive = Example & {
  split: "fresh" | "original";
  models: Record<string, Record<string, [number, number, string][]>>;
};

it("reproduces the published overall scores from the archived source ranges", () => {
  const root = "docs/evaluation/v1/";
  const archive = gunzipSync(readFileSync(root + "predictions.jsonl.gz"))
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Archive);
  const published = readFileSync(root + "scores.csv", "utf8")
    .trim()
    .split("\n")
    .filter((line) => line.includes(",overall,all,"));
  const fresh = debugCorpus();
  const examples = [...fresh, ...corpus("test")];
  expect(
    archive.map(({ models: _, split, ...rest }, index) => {
      if (split !== (index < fresh.length ? "fresh" : "original"))
        throw new Error("Unexpected split");
      return rest;
    }),
  ).toEqual(examples);
  const scores: string[] = [];
  for (const id of ["rules", ...Object.keys(backends)]) {
    const reports = { legacy: report(), pipeline: report(), alone: report() };
    for (const row of archive) {
      for (const [key, summary] of Object.entries(reports)) {
        if ((row.split === "original") !== (key === "legacy")) continue;
        const predictions = row.models[id]![key]!.map(([start, end, type]) => ({
          start,
          end,
          type,
        }));
        record(summary, row, predictions);
      }
    }
    for (const [key, summary] of Object.entries(reports)) {
      if (key === "alone" && id === "rules") continue;
      scores.push([id, "overall", "all", ...Object.values(summary.overall), key].join(","));
    }
  }
  expect(scores).toEqual(published);
});
