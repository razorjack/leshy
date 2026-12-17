import { resolveConfig } from "../../src/core/config.ts";
import type { Span } from "../../src/core/types.ts";
import type { Model } from "./predict.ts";

// Candidate policy runs after the cache. Use the desktop defaults for GLiNER
// and the edition-one score floor for the experimental Nym adapters.
export const policy = (model: Model) => {
  const config = resolveConfig();
  const enabled = config.detectors.filter(
    (detector) => detector.kind === "semantic" && detector.enabled,
  );
  const thresholds = new Map(
    enabled.map((detector) => {
      let threshold = 0.15;
      if (model === "gliner-x-small" && detector.kind === "semantic") {
        threshold = detector.threshold ?? config.semantic.threshold;
        if (threshold < 0.15) throw new Error("Requested cutoff below cached GLiNER floor");
      }
      return [detector.id, threshold];
    }),
  );
  return {
    config,
    filter: (spans: Span[]) =>
      spans.filter((span) => span.score >= (thresholds.get(span.detector) ?? Infinity)),
  };
};
