import userConfig from "../../../leshy.config.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { cutoff, type Candidate } from "../pipeline.ts";

export const candidate: Candidate = {
  defaults: { floor: 0 },
  build: (settings) => ({
    config: resolveConfig(userConfig),
    select: (_, read) => cutoff(read("gliner"), settings.floor!),
  }),
};
