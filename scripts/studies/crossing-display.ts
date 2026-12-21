/// <reference types="node" />
import assert from "node:assert/strict";
import { findLeftovers } from "../../src/core/leftovers.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import type { ScrubResult, Span } from "../../src/core/types.ts";

// The original source interval still owns the fake. Only the displayed
// interval changes. Never use the shortened text as a new generation seed.
export const displaySeparators = (
  input: string,
  old: ScrubResult,
  next: Span[],
  keep: string[],
): ScrubResult => {
  assert.equal(old.replacements.length, next.length);
  const fakes = new Set(old.replacements.map((r) => unstyled(r.fake)));
  let cursor = 0,
    output = "";
  const replacements = old.replacements.map((r, i) => {
    const s = next[i]!;
    assert(s.start >= r.sourceStart && s.start < s.end && s.end === r.sourceEnd);
    assert.equal(input.slice(s.start, s.end), s.text);
    assert.equal(r.type, s.type);
    if (s.start !== r.sourceStart) {
      assert(/^[|│,;:][ \t]+$/u.test(input.slice(r.sourceStart, s.start)));
      assert(!fakes.has(unstyled(s.text)));
    }
    output += input.slice(cursor, s.start);
    const start = output.length;
    output += r.fake;
    cursor = s.end;
    return { ...r, start, end: output.length, sourceStart: s.start };
  });
  output += input.slice(cursor);
  const leftovers = findLeftovers(input, next, keep);
  assert.deepEqual(leftovers, old.leftovers);
  return { output, replacements, leftovers };
};
