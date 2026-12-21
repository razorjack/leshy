import { strict as assert } from "node:assert";
import { release } from "node:os";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { digest } from "../climb/score.ts";
import { sources } from "../climb/identity.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { record, report } from "../benchmark/score.ts";
import type { Example } from "../benchmark/corpus.ts";

type Triple = [number, number, string];
type Result = { alone: Triple[]; final: Triple[]; text: string };
type Pair = { id: string; before: Result; after: Result };
type PanelRow = Example & {
  models: Record<string, { alone?: Triple[]; pipeline?: Triple[]; legacy?: Triple[] }>;
};
const rows: PanelRow[] = gunzipSync(readFileSync("docs/evaluation/v1/predictions.jsonl.gz"))
  .toString()
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const run = process.argv[2];
if (!run || !/^[a-z0-9_-]+$/.test(run)) throw Error("Expected bridge run name");
const identity = {
  host: hardware(),
  kernel: release(),
  old: sources([".benchmark/edition1"]),
  source: sourceHash(),
  harness: sources(["scripts/edition2/bridge.ts", "scripts/edition2/fixed.ts"]),
  archive: digest(rows),
  load: "shared",
  threads: 2,
  workers: 6,
};
const replay = (model: string, size: number) => {
  const pairs: Pair[] = [];
  for (let part = 0; part < Math.ceil(size / 420); part++) {
    const { data, checksum } = JSON.parse(
      readFileSync(".benchmark/edition2/" + run + "/" + model + "-" + part + ".json", "utf8"),
    );
    assert.equal(checksum, digest([digest(identity), { model, part }, data]));
    assert.equal(data.length, 420);
    pairs.push(...data);
  }
  const segments = [];
  for (const [start, end] of [
    [0, 600],
    [600, 2520],
  ] as const) {
    if (end > size) continue;
    const before = report(),
      after = report();
    let changedText = 0;
    for (let i = start; i < end; i++) {
      const row = rows[i]!,
        pair = pairs[i]!,
        reference = row.models[model]!;
      assert.equal(row.id, pair.id);
      assert.deepEqual(pair.before.final, reference.pipeline ?? reference.legacy);
      if (start === 0) assert.deepEqual(pair.before.alone, reference.alone);
      for (const [summary, prediction] of [
        [before, pair.before],
        [after, pair.after],
      ] as const)
        record(
          summary,
          row,
          prediction.final.map(([start, end, type]) => ({ start, end, type })),
        );
      changedText += Number(pair.before.text !== pair.after.text);
    }
    segments.push({
      model,
      split: start === 0 ? "fresh" : "original",
      before: before.overall,
      after: after.overall,
      changedText,
    });
  }
  return segments;
};
console.log(
  JSON.stringify(
    {
      identity: { ...identity, workers: 1 },
      results: [...replay("rules", 2520), ...replay("gliner-multi-pii", 600)],
    },
    null,
    2,
  ),
);
