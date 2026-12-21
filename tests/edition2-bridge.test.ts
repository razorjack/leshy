import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { sources } from "../scripts/climb/identity.ts";
import { digest } from "../scripts/climb/score.ts";
import { adapters } from "../scripts/worker/plan.ts";
import type { counts } from "../scripts/benchmark/score.ts";

type Totals = ReturnType<typeof counts>;
type Row = {
  split: string;
  model: string;
  archive: Totals;
  before: Totals;
  after: Totals;
  alone: Totals;
  changes: Record<
    | "archiveRanges"
    | "modelRanges"
    | "scores"
    | "finalRanges"
    | "text"
    | "gained"
    | "lost"
    | "newMiss"
    | "recovered",
    number
  >;
};
const read = (file: string) => readFileSync("docs/" + file, "utf8");
const { identity, results, checksum } = JSON.parse(read("research/edition2/bridge.json"));
const rows: Row[] = results;
const pilot = JSON.parse(read("research/worker-pilot/x64-screen.json"));
const [header, ...csv] = read("evaluation/v1/scores.csv")
  .trim()
  .split("\n")
  .map((line) => line.split(","));

it("pairs both archived corpora on the pinned Ryzen build", () => {
  const archive = gunzipSync(readFileSync("docs/evaluation/v1/predictions.jsonl.gz"))
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(identity).toMatchObject({
    source: pilot.meta.source,
    host: pilot.meta.host,
    old: "280f0def395100adec9739f2a41d10a15261fcd6d174fceebcab18716fef9774",
    harness: sources(["scripts/edition2/bridge.ts", "scripts/edition2/fixed.ts"]),
    archive: digest(archive),
    threads: 2,
    workers: 6,
    load: "shared",
  });
  expect(digest(rows)).toBe(checksum);
  expect(rows.map((r) => [r.model, r.split])).toEqual(
    adapters.flatMap((id) => [
      [id, "fresh"],
      [id, "original"],
    ]),
  );
});

it("reconciles all archived totals and balances paired changes for each model and split", () => {
  for (const { model, split, archive, before, after, alone, changes } of rows) {
    const fresh = split === "fresh";
    const baseline = csv.find(
      (row) =>
        row[0] === model && row[1] === "overall" && row.at(-1) === (fresh ? "pipeline" : "legacy"),
    )!;
    const expected = Object.fromEntries(
      header!.slice(3, -1).map((field, i) => [field, Number(baseline[i + 3])]),
    );
    expect(archive).toEqual(expected);
    for (const score of [archive, before, after, alone]) {
      expect(score.documents).toBe(fresh ? 600 : 1920);
      expect(score.full + score.partial + score.missed).toBe(fresh ? 810 : 2760);
      expect(score.sensitive).toBe(archive.sensitive);
      expect(score.clean).toBe(archive.clean);
      expect(score.negatives).toBe(fresh ? 180 : 360);
      expect(score.falseAlarms).toBeLessThanOrEqual(score.negatives);
      expect(score.leaking).toBeLessThanOrEqual(score.documents - score.negatives);
    }
    expect(before.exposed - after.exposed).toBe(changes.gained - changes.lost);
    expect(before.missed - after.missed).toBe(changes.recovered - changes.newMiss);
    if (changes.archiveRanges === 0) expect(before).toEqual(archive);
    if (changes.finalRanges === 0) expect(after).toEqual(before);
    if (model === "rules") expect(before).toEqual(archive);
  }
});

it("reconciles the serial Mac control with the archive and the Ryzen rules baseline", () => {
  const replay = JSON.parse(read("research/edition2/arm-replay.json"));
  expect(replay.identity).toMatchObject({
    source: identity.source,
    old: identity.old,
    harness: identity.harness,
    archive: identity.archive,
    host: { cpu: "Apple M1 Pro", arch: "arm64" },
    workers: 1,
    threads: 2,
  });
  expect(replay.results).toHaveLength(3);
  for (const entry of replay.results) {
    const row = rows.find((r) => r.model === entry.model && r.split === entry.split)!;
    expect(entry.before).toEqual(row.archive);
    if (entry.model === "rules") {
      expect(entry.after).toEqual(row.after);
      expect(entry.changedText).toBe(row.changes.text);
    } else {
      expect(entry).toMatchObject({
        model: "gliner-multi-pii",
        split: "fresh",
        after: { full: 646, missed: 153 },
      });
    }
  }
});

it("derives both historical tables from the aggregate report", () => {
  const table = read("research/edition2/bridge.md")
    .split("\n")
    .filter((line) => line.startsWith("| "))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter((cells) => cells[0] !== "Adapter" && !cells[0]?.startsWith("--"));
  const expected = ["fresh", "original"].flatMap((split) =>
    rows
      .filter((r) => r.split === split)
      .map(({ model, changes, before, after }) => [
        model,
        String(changes.archiveRanges),
        ...(["full", "missed", "falseAlarms", "excess"] as const).map(
          (field) => before[field] + " → " + after[field],
        ),
        String(changes.text),
      ]),
  );
  expect(table).toEqual(expected);
  for (const row of rows)
    expect(row.changes).toMatchObject({ modelRanges: 0, scores: 0, lost: 0, newMiss: 0 });
});
