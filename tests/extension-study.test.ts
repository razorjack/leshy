import { expect, it } from "vite-plus/test";
import { unstyled } from "../src/core/detect/terminal.ts";
import type { ScrubResult, Span } from "../src/core/types.ts";
import { extensionCases } from "../scripts/studies/extension-cases.ts";
import {
  compare,
  inspectExpansion,
  observe,
  reading,
} from "../scripts/studies/extension-measures.ts";
import { digest } from "../scripts/climb/score.ts";
import type { Case } from "../scripts/climb/data.ts";

for (const [panel, hash] of [
  ["incidents", "e3826c17636b185d897d4867ae77791fc97bebc9a311e4c6b0db232988781688"],
  ["clients", "08af08bd24d4cb406acd534c2061e4eef05dcf5a55b15f730d2b2d0c736236b6"],
] as const)
  it("keeps the frozen " + panel + " cases paired and preserves the visible names", () => {
    const rows = extensionCases(panel);
    expect(digest(rows)).toBe(hash);
    const lookup = new Map(rows.map((r) => [r.id, r]));
    const names = new Set<string>();
    const frames = new Set<string>();
    for (const row of rows.filter((r) => r.gold.length)) {
      const [frame, index] = row.id.split("/");
      frames.add(frame!);
      const control = lookup.get(row.id.replace("/positive/", "/control/"))!;
      const plain = lookup.get([frame, index, "positive", "plain"].join("/"))!;
      const m = plain.gold[0]!;
      const value = plain.input.slice(m.start, m.end);
      names.add(value);
      expect(control.gold).toHaveLength(0);
      expect(unstyled(control.input)).toContain(value);
      for (const mark of row.gold)
        expect(unstyled(row.input.slice(mark.start, mark.end))).toBe(value);
      if (row.format === "edit")
        expect(row.input).toBe(lookup.get(row.id.replace("/edit", "/block"))!.input + "\nretry=1");
    }
    expect(frames.size).toBe(24);
    expect(names.size).toBe(20);
    expect(rows.filter((r) => r.format === "window")).toHaveLength(192);
    expect(rows.reduce((n, r) => n + r.gold.length, 0)).toBe(3968);
  });

const person = (start: number, end: number) => ({ start, end, type: "person" });
const result = (input: string, entries: [number, number, string][]): ScrubResult => {
  let cursor = 0,
    output = "";
  const replacements = entries.map(([sourceStart, sourceEnd, fake]) => {
    output += input.slice(cursor, sourceStart);
    const start = output.length;
    output += fake;
    cursor = sourceEnd;
    return {
      sourceStart,
      sourceEnd,
      start,
      end: output.length,
      fake,
      detector: "person",
      type: "person",
      label: "Person",
    };
  });
  return { output: output + input.slice(cursor), replacements, leftovers: [] };
};

it("does not mistake digits inside a split style command for name coverage", () => {
  const input = "Ana\x1b[0m Sun";
  const mark = person(0, input.length);
  expect(reading(input, mark, result(input, [[5, 6, "X"]])).whole).toBe(true);
  expect(
    reading(
      input,
      mark,
      result(input, [
        [0, 3, "Jen"],
        [8, 11, "Lee"],
      ]),
    ).partial,
  ).toBe(false);
});
it("distinguishes new repeat and edit disagreements from fixed-range churn", () => {
  const input = "Ana Sun | Ana Sun";
  const row: Case = { input, id: "double", format: "block", gold: [person(0, 7), person(10, 17)] };
  const old = observe(
    row,
    result(input, [
      [0, 3, "Jen"],
      [10, 13, "Jen"],
    ]),
  );
  const current = observe(
    row,
    result(input, [
      [0, 7, "Jan May"],
      [10, 13, "Jen"],
    ]),
  );
  expect(compare(row, old, current, [old, old])).toMatchObject({
    newRepeat: 1,
    newEdit: 1,
    repaired: 1,
    expanded: 1,
    churn: 0,
    newConflict: 0,
  });
  const conflict = observe(
    row,
    result(input, [
      [0, 7, "Jan May"],
      [10, 17, "Jan Roe"],
    ]),
  );
  expect(compare(row, old, conflict).newConflict).toBe(1);
});
it("checks entity type even when the candidate covers every marked character", async () => {
  const input = "Opal Fen";
  const row: Case = {
    input,
    id: "trade",
    format: "plain",
    gold: [{ start: 0, end: 8, type: "org" }],
  };
  const span: Span = {
    ...person(0, 8),
    text: input,
    source: "semantic",
    detector: "person",
    score: 0.9,
  };
  const out = result(input, [[0, 8, "Mia Day"]]);
  expect(await inspectExpansion(row, out, span, async () => out)).toEqual({
    offTarget: 1,
    wrongFake: 0,
    literal: 0,
  });
});
