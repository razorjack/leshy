/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import type { Span } from "../../src/core/types.ts";

type Range = Pick<Span, "start" | "end">;
export interface Intervention {
  input: string;
  control: Range;
  removed: Range;
  withhold: boolean;
  restore: boolean;
  crossing: boolean;
  excluded: number;
  observed?: Span[];
  substitute?: Span[];
  restoreRegions?: Range[];
}

let active: Intervention | undefined;
export const intervene = async <T>(settings: Intervention, run: () => Promise<T>) => {
  assert(!active);
  active = settings;
  try {
    return await run();
  } finally {
    active = undefined;
  }
};

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
const inside = (a: Range, b: Range) => b.start <= a.start && a.end <= b.end;

export const supply = (spans: Span[], input: string) => {
  const trial = active;
  if (!trial || input !== trial.input) return spans;
  trial.observed?.push(...spans);
  const kept = spans.filter((s) => {
    if (!overlaps(s, trial.removed)) return true;
    if (!inside(s, trial.control)) trial.crossing = true;
    if (trial.withhold) trial.excluded++;
    return !trial.withhold;
  });
  if (!trial.substitute) return kept;
  assert(trial.withhold);
  return [...kept, ...trial.substitute].sort((a, b) => a.start - b.start);
};

export const mask = (spans: Span[], input: string) => {
  const trial = active;
  if (!trial || input !== trial.input) return spans;
  if (trial.restoreRegions) {
    const safe = trial.restoreRegions.filter((region) =>
      spans.every((span) => !overlaps(span, region) || inside(span, region)),
    );
    return spans.filter((span) => !safe.some((region) => inside(span, region)));
  }
  return spans.filter((s) => {
    if (!overlaps(s, trial.control)) return true;
    if (!inside(s, trial.control)) trial.crossing = true;
    return !trial.restore;
  });
};

// Load the two call-site substitutions only in the dedicated replay process.
export const install = () => {
  const root = new URL("../../src/core/", import.meta.url);
  const patches = new Map([
    [
      new URL("detect/resolve.ts", root).href,
      [
        "supply",
        "findRepeats(settledSpans, input,",
        "findRepeats(supply(settledSpans,input), input,",
      ],
    ],
    [
      new URL("engine.ts", root).href,
      [
        "mask",
        "const spans = await detect(input, context);",
        "const spans = mask(await detect(input,context),input);",
      ],
    ],
  ] as const);
  registerHooks({
    load(url, context, next) {
      const patch = patches.get(url);
      if (!patch) return next(url, context);
      const [fn, anchor, change] = patch;
      const source = readFileSync(new URL(url), "utf8");
      assert.equal(source.split(anchor).length, 2, "Unexpected call site in " + url);
      patches.delete(url);
      return {
        shortCircuit: true,
        format: "module-typescript",
        source:
          "import {" +
          fn +
          "} from " +
          JSON.stringify(import.meta.url) +
          ";\n" +
          source.replace(anchor, change),
      };
    },
  });
  return () => assert.equal(patches.size, 0, "Engine loaded before intervention");
};
