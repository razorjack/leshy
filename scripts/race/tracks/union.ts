import { cutoff, nymPolicy, type Candidate } from "../pipeline.ts";

export const candidate: Candidate = {
  defaults: { glinerFloor: 0, nymFloor: 0.15 },
  build: (settings) => {
    const { config, filter } = nymPolicy();
    return {
      config,
      select: (_, read) => [
        ...cutoff(read("gliner"), settings.glinerFloor!),
        ...filter(cutoff(read("nym"), settings.nymFloor!)),
      ],
    };
  },
};
