import userConfig from "../../../leshy.config.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { cutoff, nymPolicy, type Candidate } from "../pipeline.ts";

export const candidate: Candidate = {
  defaults: { trigger: 0, nymFloor: 0.15 },
  build: (settings) => {
    const { filter } = nymPolicy();
    return {
      config: resolveConfig(userConfig),
      select: (_, read) => {
        const primary = read("gliner");
        if (primary.some((span) => span.score >= settings.trigger!)) return primary;
        return [...primary, ...filter(cutoff(read("nym"), settings.nymFloor!))];
      },
    };
  },
};
