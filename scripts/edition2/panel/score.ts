import { strict as assert } from "node:assert";
import { digest } from "../../climb/score.ts";
import { open, close, strip, type Row } from "./input.ts";

interface Range {
  start: number;
  end: number;
}
interface Edit {
  sourceStart: number;
  sourceEnd: number;
  fake: string;
}
const mask = (input: string, spans: Range[]) => {
  const bits = new Uint8Array(input.length);
  for (const { start, end } of spans) {
    assert(
      Number.isInteger(start) &&
        Number.isInteger(end) &&
        start >= 0 &&
        start < end &&
        end <= input.length,
    );
    bits.fill(1, start, end);
  }
  return bits;
};
const letters = (row: Row, mark: Range, bits: Uint8Array) => {
  const value = row.input.slice(mark.start, mark.end);
  return [...value.matchAll(/[\p{L}\p{N}]/gu)]
    .map((match) => {
      const start = mark.start + match.index;
      return bits.subarray(start, start + match[0].length).includes(0) ? "0" : "1";
    })
    .join("");
};
export const state = (bits: string) =>
  bits.includes("1") ? Number(bits.includes("0") ? 1 : 2) : 0;
export const delta = (left: string, right: string) => {
  assert.equal(left.length, right.length);
  let gained = 0,
    lost = 0;
  for (let i = 0; i < left.length; i++) {
    if (left[i] === right[i]) continue;
    if (left[i] === "1") lost++;
    else gained++;
  }
  return { gained, lost };
};
const consistency = (row: Row, edits: Edit[]) => {
  const groups = new Map<string, (string | undefined)[]>();
  for (const mark of row.marks) {
    if (mark.role === "tech" || mark.ambiguous) continue;
    const key = mark.group + "|" + row.input.slice(mark.start, mark.end);
    const group = groups.get(key) ?? [];
    group.push(edits.find((e) => e.sourceStart === mark.start && e.sourceEnd === mark.end)?.fake);
    groups.set(key, group);
  }
  const repeats = [...groups.values()].filter((g) => g.length > 1);
  const eligible = repeats.filter((g) => !g.includes(undefined));
  return {
    repeats: repeats.length,
    eligible: eligible.length,
    inconsistent: eligible.filter((g) => new Set(g).size > 1).length,
  };
};
export const score = (row: Row, spans: Range[], edits: Edit[], output: string) => {
  const { input, marks } = row;
  const before = mask(input, spans);
  const after = mask(
    input,
    edits.map((e) => ({ start: e.sourceStart, end: e.sourceEnd })),
  );
  const sensitive = marks.filter((m) => m.role !== "tech");
  const targets = sensitive.map((mark) => ({
    role: mark.role,
    ambiguous: mark.ambiguous,
    before: letters(row, mark, before),
    after: letters(row, mark, after),
    literal: strip(output).includes(input.slice(mark.start, mark.end)),
  }));
  const technical = marks.filter((m) => m.role === "tech");
  const damaged = technical.filter((m) => after.subarray(m.start, m.end).includes(1)).length;
  const extra = after.slice();
  for (const m of sensitive) extra.fill(0, m.start, m.end);
  for (const code of [open, close]) {
    for (let pos = input.indexOf(code); pos !== -1; pos = input.indexOf(code, pos + code.length))
      extra.fill(0, pos, pos + code.length);
  }
  return {
    targets,
    technical: technical.length,
    damaged,
    extra: extra.reduce((n, x) => n + x, 0),
    rawChange: spans.length > 0,
    changed: input !== output,
    text: digest(output),
    ...consistency(row, edits),
  };
};
export type Score = ReturnType<typeof score>;
export type Outcome = Score | { failure: "alignment" | "length"; omitted: number };
export interface Pair {
  positive: Outcome;
  clean: Outcome;
}
export const complete = (pair: Pair): pair is { positive: Score; clean: Score } =>
  !("failure" in pair.positive || "failure" in pair.clean);
export const clear = (record: Score) => record.targets.filter((t) => !t.ambiguous);
