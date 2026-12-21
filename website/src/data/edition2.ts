import { backends, type Backend } from "../../../scripts/benchmark/v1/models.ts";
import sizes from "../../../docs/evaluation/v1/runtime.csv?raw";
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
    const time = both(
      nativeRuns.filter((row) => row.cell("model") === id),
      188,
    );
    const mb = asset.number("bytes") / 1e6;
    const raw = [
      number("rawFull"),
      number("rawPartial"),
      number("rawWhole"),
      number("rawAlarms"),
      number("exposed") + number("gained") - number("lost"),
    ];
    const final = [
      number("full"),
      number("partial"),
      number("whole"),
      number("alarms"),
      number("exposed"),
    ];
    for (const counts of [raw, final]) {
      if (counts.slice(0, 3).reduce((a, b) => a + b, 0) !== 136)
        throw Error("Unexpected common panel");
    }
    return { id, name, url, mb, raw, final, damaged: number("damaged"), time };
  })
  .sort((a, b) => b.final[0]! - a.final[0]!);
if (new Set(models.map((m) => m.id)).size !== 12) throw Error("Expected eleven models and rules");
