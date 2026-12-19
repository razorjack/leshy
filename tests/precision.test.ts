import { expect, it } from "vite-plus/test";
import { coverageDelta, pairedChanges, touchedControl } from "../scripts/studies/coverage-delta.ts";
import { precisionCases } from "../scripts/studies/precision.ts";

it("keeps matched comparisons aligned and confirmation messages disjoint", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = precisionCases(split);
    expect(rows.length).toBe(51840);
    for (let offset = 0; offset < rows.length; offset += 5) {
      const templates = new Set<string>();
      const signatures = [];
      for (const row of rows.slice(offset, offset + 5)) {
        inputs.add(row.input);
        ids.add(row.id);
        const spans = [...row.gold, ...row.controls].sort((a, b) => b.start - a.start);
        let text = row.input;
        for (const { start, end } of spans) {
          if (start < 0 || start >= end || end > text.length) throw new Error(row.id);
          text = text.slice(0, start) + "@" + text.slice(end);
        }
        templates.add(text);
        signatures.push(
          row.gold
            .map((mark) => mark.type)
            .sort()
            .join("+"),
        );
        if (row.input.startsWith("{")) JSON.parse(row.input);
      }
      if (templates.size !== 1 || signatures.join(",") !== "org+person,person,org,,org")
        throw new Error("Unpaired cases at " + offset);
    }
  }
  expect(inputs.size).toBe(103680);
  expect(ids.size).toBe(inputs.size);
});

it("reports offset losses even if total masked length and document risk are unchanged", () => {
  const row = {
    id: "repeat",
    format: "test",
    input: "🪵 Lee / Lee",
    gold: [
      { start: 3, end: 6, type: "person" as const },
      { start: 9, end: 12, type: "person" as const },
    ],
    controls: [{ start: 6, end: 9 }],
  };
  const before = [{ sourceStart: 2, sourceEnd: 6 }];
  const after = [{ sourceStart: 8, sourceEnd: 12 }];
  expect(coverageDelta(row, before, after)).toEqual({
    lost: 3,
    gained: 3,
    restored: 1,
    damaged: 1,
    visibleDamaged: 1,
    visibleRestored: 1,
  });
  expect(touchedControl(row, before)).toBe(false);
  expect(touchedControl(row, after)).toBe(true);
  expect(touchedControl({ ...row, gold: [] }, after)).toBe(false);
});

it("reports offset losses and clean or mixed alarms even when totals cancel", () => {
  const row = {
    id: "case",
    format: "text",
    input: "abc def",
    gold: [],
    controls: [{ start: 4, end: 7 }],
  };
  const clean = { spans: [], unsafe: false, output: "original" };
  const changed = { spans: [{ sourceStart: 4, sourceEnd: 7 }], unsafe: false, output: "changed" };
  const changes = pairedChanges();
  changes.record(row, clean, changed);
  changes.record(row, changed, clean);
  changes.record({ ...row, fragments: ["abc"] }, clean, changed);
  const mixed = { ...row, gold: [{ start: 0, end: 3, type: "person" }] };
  const covered = { spans: [{ sourceStart: 0, sourceEnd: 3 }], unsafe: false, output: "masked" };
  const exposed = { ...changed, unsafe: true };
  changes.record(mixed, covered, exposed);
  changes.record(mixed, exposed, covered);
  expect(changes.counts).toEqual({
    gained: 3,
    lost: 3,
    restored: 6,
    damaged: 6,
    visibleDamaged: 6,
    visibleRestored: 6,
    visibleDamageDocuments: 2,
    damageDocuments: 2,
    lossDocuments: 1,
    newUnsafe: 1,
    resolvedUnsafe: 1,
    newAlarms: 1,
    clearedAlarms: 1,
    newMixed: 1,
    clearedMixed: 1,
    differentOutputs: 5,
  });
});

it("separates style bytes from visible damage without exempting any marked unit", () => {
  const row = {
    id: "styled",
    format: "text",
    input: "A\x1b[31mB\x1b[0m!",
    gold: [{ start: 0, end: 7, type: "person" }],
  };
  const full = [{ sourceStart: 0, sourceEnd: 12 }];
  const letters = [
    { sourceStart: 0, sourceEnd: 1 },
    { sourceStart: 6, sourceEnd: 7 },
  ];
  expect(coverageDelta(row, letters, full)).toEqual({
    gained: 5,
    lost: 0,
    damaged: 5,
    visibleDamaged: 1,
    restored: 0,
    visibleRestored: 0,
  });
  expect(coverageDelta(row, full, letters)).toMatchObject({
    lost: 5,
    restored: 5,
    visibleRestored: 1,
  });
  const changes = pairedChanges();
  const before = { spans: [{ sourceStart: 0, sourceEnd: 7 }], output: "before", unsafe: false };
  const after = { spans: [{ sourceStart: 0, sourceEnd: 11 }], output: "after", unsafe: false };
  changes.record(row, before, after);
  expect(changes.counts).toMatchObject({
    damageDocuments: 1,
    damaged: 4,
    visibleDamageDocuments: 0,
    visibleDamaged: 0,
  });
});
