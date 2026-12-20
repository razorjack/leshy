import { resolveConfig, type ConfigOverrides } from "../../src/core/config.ts";
import type { LeshyConfig, Span } from "../../src/core/types.ts";
import { candidate, nymPipeline } from "../race/tracks/nym.ts";

// The study uses a fixed classifier. Retain the trial floor and respect
// higher per-label cutoffs, including on configs with detector overrides.
export const desktopNym = (base: LeshyConfig, overrides?: ConfigOverrides) => {
  const semantic = { threshold: candidate.defaults.floor!, ...base.semantic };
  const resolved = resolveConfig({ ...base, semantic }, overrides);
  const pipeline = nymPipeline(candidate.defaults, resolved);
  const minimum = new Map<string, number>();
  for (const detector of pipeline.config.detectors) {
    if (detector.kind === "semantic" && detector.enabled)
      minimum.set(detector.id, detector.threshold ?? resolved.semantic.threshold);
  }
  const select = (input: string, spans: Span[]) =>
    pipeline.select(input, () =>
      spans.filter((span) => span.score >= (minimum.get(span.detector) ?? Infinity)),
    );
  return { config: pipeline.config, select };
};
