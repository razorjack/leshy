import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { fingerprint, type Pair } from "../race/cache.ts";
import { evaluate } from "../race/evaluate.ts";
import { storage } from "../race/storage.ts";
import { hardware, runDirectory } from "./plan.ts";
import { runPool } from "./pool.ts";
import { examples, pairsFrom } from "./work.ts";

const summarize = async (cases: ReturnType<typeof examples>, rows: Pair[]) => {
  const models = [];
  for (const track of ["gliner", "nym"] as const) {
    const candidate = await storage("").candidate(track);
    const { result } = await evaluate(cases, rows, candidate.build(candidate.defaults), () => {});
    if (result.counts.errors) throw Error("Pilot replay failed for " + track);
    const ranges = digest(
      rows.map((row) => row[track].spans!.map((s) => [s.start, s.end, s.type, s.detector])),
    );
    models.push({ track, ranges, output: result.outputHash, counts: result.counts });
  }
  return { predictions: fingerprint(rows), models };
};

const main = async () => {
  const [suite, name, workers, threads, ...extra] = process.argv.slice(2);
  if (suite === "info") return hardware();
  if ((suite !== "screen" && suite !== "pilot" && suite !== "regression") || !name || extra.length)
    throw Error("Use info or <pilot|screen|regression> NAME WORKERS THREADS");
  const rows = examples(suite);
  const { results, meta, progress } = await runPool(
    { suite, name, workers: Number(workers), threads: Number(threads) },
    rows,
  );
  const quality =
    suite === "pilot"
      ? await summarize(rows, pairsFrom(results, rows.length))
      : results.map((r) => {
          if (!("screen" in r)) throw Error("Expected model scores");
          const { durations, ...model } = r.screen;
          if (durations.length !== rows.length) throw Error("Incomplete screen");
          return model;
        });
  const report = { meta, progress, quality, qualityHash: digest(quality) };
  const file = runDirectory(name) + "/report.json";
  if (existsSync(file)) {
    if (JSON.parse(readFileSync(file, "utf8")).qualityHash !== report.qualityHash)
      throw Error("Replay differs from completed report");
  } else writeFileSync(file, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  return report;
};
await main().then((result) => console.log(JSON.stringify(result, null, 2)));
