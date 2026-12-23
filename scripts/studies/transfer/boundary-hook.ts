import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import type { Span } from "../../../src/core/types.ts";
import { sortMerged, type Range } from "../../../src/core/detect/ranges.ts";

interface Trace {
  input: string;
  early: Range[];
  late: Range[];
  candidates: Span[];
  adjacent: Span[];
  merged: Span[];
  settled: Span[];
}
let active: Trace | undefined;
const same = (a: Range, b: Range) => a.start === b.start && a.end === b.end;

export const trace = async <T>(
  input: string,
  run: () => Promise<T>,
  early: Range[] = [],
  late: Range[] = [],
) => {
  assert(!active);
  const state: Trace = {
    input,
    early,
    late,
    candidates: [],
    adjacent: [],
    merged: [],
    settled: [],
  };
  active = state;
  try {
    return { result: await run(), state };
  } finally {
    active = undefined;
  }
};
export const capture = (
  input: string,
  candidates: Span[],
  adjacent: Span[],
  merged: Span[],
  settled: Span[],
) => {
  if (active?.input !== input) return;
  active.candidates.push(...candidates);
  active.adjacent.push(...adjacent);
  active.merged.push(...merged);
  active.settled.push(...settled);
};
export const protect = (input: string, ranges: Range[]) => {
  if (active?.input !== input || !active.early.length) return ranges;
  return sortMerged([...ranges, ...active.early]);
};
export const remove = (input: string, spans: Span[]) => {
  const state = active;
  if (state?.input !== input || !state.late.length) return spans;
  return spans.filter((s) => !state.late.some((r) => same(r, s)));
};

// Both interventions run on the original input only, never on a projected terminal scan.
export const install = () => {
  const root = new URL("../../../src/core/", import.meta.url);
  const patches = new Map<string, [string, string][]>([
    [
      new URL("detect/resolve.ts", root).href,
      [
        ["const protectedRanges = protectCompanies(", "const inferredRanges = protectCompanies("],
        [
          "const visibleCandidates =",
          "const protectedRanges = protect(input,inferredRanges); const visibleCandidates =",
        ],
        [
          "const mergedSpans = dropWeakGuesses(mergeAdjacent(visibleCandidates, input), input, detectors);",
          "const adjacent = mergeAdjacent(visibleCandidates, input); const mergedSpans = dropWeakGuesses(adjacent, input, detectors);",
        ],
        [
          "const { roles, processEnds } = serviceRoles",
          "capture(input,candidates,adjacent,mergedSpans,settledSpans); const { roles, processEnds } = serviceRoles",
        ],
      ],
    ],
    [
      new URL("engine.ts", root).href,
      [
        [
          "const spans = await detect(input, context);",
          "const spans = remove(input,await detect(input,context));",
        ],
      ],
    ],
  ]);
  registerHooks({
    load(url, context, next) {
      const edits = patches.get(url);
      if (!edits) return next(url, context);
      let source = readFileSync(new URL(url), "utf8");
      for (const [anchor, change] of edits) {
        assert.equal(source.split(anchor).length, 2, "Unexpected call site in " + url);
        source = source.replace(anchor, change);
      }
      patches.delete(url);
      return {
        shortCircuit: true,
        format: "module-typescript",
        source:
          "import {capture,protect,remove} from " +
          JSON.stringify(import.meta.url) +
          ";\n" +
          source,
      };
    },
  });
  return () => assert.equal(patches.size, 0);
};
