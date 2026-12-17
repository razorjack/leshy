import { scrub } from "../../src/core/engine.ts";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { policy } from "../climb/target.ts";
import { digest } from "../climb/score.ts";
import { collect, loadModels, type Pair } from "./cache.ts";
import { development } from "./corpus.ts";
import { evaluate } from "./evaluate.ts";
import { tracks } from "./pipeline.ts";
import { storage } from "./storage.ts";

export const smoke = async () => {
  const dev = development();
  const cases = ["chat", "cleanSql", "change", "logTail"].map(
    (format) => dev.find((row) => row.format === format)!,
  );
  const sources = await loadModels();
  const rows = await collect(cases, sources, () => {});
  const replay: Pair[] = JSON.parse(JSON.stringify(rows));
  for (const track of tracks) {
    const candidate = await storage("").candidate(track);
    const { result } = await evaluate(cases, replay, candidate.build(candidate.defaults), () => {});
    if (result.counts.errors || result.counts.violations)
      throw new Error("Smoke check failed for " + track);
    if (track === "gliner" || track === "nym") {
      const nym = policy("nym-small");
      const config = track === "gliner" ? resolveConfig(userConfig) : nym.config;
      const hashes = [];
      for (const { input } of cases) {
        const spans = await sources[track](input);
        const output = await scrub(input, {
          config,
          semantic: async () => (track === "nym" ? nym.filter(spans) : spans),
        });
        hashes.push(digest([output, [track]]));
      }
      if (result.outputHash !== digest(hashes))
        throw new Error("Baseline parity failed for " + track);
    }
  }
  return { documents: cases.length, tracks, parity: true };
};
