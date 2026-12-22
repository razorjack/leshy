import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import type { Model } from "../race/pipeline.ts";
import { storage } from "../race/storage.ts";
import type { Row } from "./worker.ts";

export const resolver = async (model: Model, floor?: number) => {
  const candidate = await storage("").candidate(model);
  const settings = { ...candidate.defaults, floor: floor ?? candidate.defaults.floor! };
  const pipeline = candidate.build(settings);
  const summary = report();
  const resolve = async (example: Case, row: Row) => {
    const { input } = example;
    const entries = restore(input, row.spans);
    const result = await scrub(input, {
      config: pipeline.config,
      semantic: async () =>
        pipeline.select(input, (requested) => {
          if (requested !== model) throw Error("Unexpected model");
          return entries;
        }),
    });
    const before = summary.risks.length;
    score(summary, example, result);
    const gaps = summary.risks.slice(before).filter((r) => r.startsWith("unit:"));
    const ranges = result.replacements.map((r) => [r.sourceStart, r.sourceEnd, r.type]);
    return {
      ...row,
      resolved: digest(ranges),
      output: digest(result.output),
      full: digest(result),
      gaps,
    };
  };
  return { resolve, counts: summary.counts, settings };
};
export type Resolver = Awaited<ReturnType<typeof resolver>>;
export type Resolved = Awaited<ReturnType<Resolver["resolve"]>>;
