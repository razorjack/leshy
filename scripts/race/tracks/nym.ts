import { cutoff, nymPolicy, type Candidate } from "../pipeline.ts";

export const candidate: Candidate = {
  defaults: { floor: 0.15 },
  build: (settings) => {
    const { config, filter } = nymPolicy();
    return { config, select: (_, read) => filter(cutoff(read("nym"), settings.floor!)) };
  },
};
