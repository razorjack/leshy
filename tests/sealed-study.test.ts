import { expect, it } from "vite-plus/test";
import { validatePairs } from "../scripts/studies/sealed-panel.ts";
import { transitions, stages, stageReport, verifyCopy } from "../scripts/studies/paired-stages.ts";
import { additionEffect } from "../scripts/studies/addition-score.ts";

const item = {
  id: "one",
  family: "logs",
  positive: "who={{person|𐐀sa}}\nvia {{org|A i B}}",
  clean: "who={{tech|broker}}\nvia {{tech|Web App}}",
};
const empty = { output: "", replacements: [], leftovers: [] };

it("checks independent pair roles, counts and projections", () => {
  const { rows, totals } = validatePairs([item]);
  expect(totals).toEqual({ person: 1, org: 1, tech: 2 });
  expect(rows).toHaveLength(18);
  expect(() => validatePairs([{ ...item, clean: "{{tech|cmd}}" }])).toThrow();
  expect(() => validatePairs([{ ...item, clean: item.positive }])).toThrow();
  expect(() => validatePairs([item, item])).toThrow();
});

it("checks copied letters and counts organization connectors at both stages", () => {
  const row = validatePairs([item]).rows[0]!;
  const input = row.input;
  const adapter = [
    { start: 4, end: 6 },
    { start: input.length - 3, end: input.length - 2 },
  ];
  const result = { ...empty, output: input };
  expect(stages(row, adapter, adapter, result).map((s) => s.adapter)).toEqual([
    "partial",
    "partial",
  ]);
  expect(() => verifyCopy(input, row.gold[0]!, empty)).toThrow();
});

it("distinguishes hidden losses from partial and isolated transitions", () => {
  expect(transitions(["covered", "whole"], ["whole", "covered"])).toMatchObject({
    CW: 1,
    WC: 1,
    hidden: 1,
  });
  expect(transitions(["covered"], ["whole"]).hidden).toBe(0);
  expect(transitions(["partial"], ["whole"]).hidden).toBe(0);
  expect(() => transitions([], ["covered"])).toThrow();
});

it("keeps the interaction sign separate from the winner and groups presentations", () => {
  const { rows } = validatePairs([item]);
  const covered = { adapter: "covered", policy: "covered", final: "covered" } as const;
  const whole = { adapter: "whole", policy: "whole", final: "whole" } as const;
  const pairs = rows
    .filter((row) => row.format === "block" && row.gold.length)
    .map((row) => ({
      row,
      g: [covered, covered],
      n: [whole, { ...whole, final: "covered" as const }],
    }));
  expect(stageReport(pairs).find((r) => r.group === "block")).toMatchObject({
    incidents: 1,
    marks: 6,
    adapter: 6,
    final: 3,
    change: -50,
    negative: 1,
  });
});

it("detects remote losses despite net gains on the target", () => {
  const row = validatePairs([item]).rows[0]!;
  const spans = row.gold.map((m) => ({ sourceStart: m.start, sourceEnd: m.end }));
  const a = {
    output: "a",
    unsafe: true,
    spans: [{ ...spans[1]!, sourceEnd: spans[1]!.sourceStart + 1 }],
  };
  const b = { output: "b", unsafe: true, spans: [spans[0]!] };
  expect(additionEffect(row, 0, a, b)).toMatchObject({
    otherLetter: true,
    remoteLetter: true,
    newUnsafe: false,
    lostUnits: 1,
    gainedUnits: 4,
  });
});
