import { expect, it } from "vite-plus/test";
import { separatorCases, separators } from "../scripts/studies/separators.ts";
import { accentCases } from "../scripts/studies/accents.ts";

it("swaps only two separator positions at fixed UTF-16 offsets", () => {
  const seen = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    const rows = separatorCases(split);
    expect(rows).toHaveLength(5952);
    const original = new Set(accentCases(split).map((row) => row.input));
    let shared = 0;
    for (const [i, row] of rows.entries()) {
      if (seen.has(row.input)) throw Error(row.id);
      seen.add(row.input);
      if (original.has(row.input)) shared++;
      if (row.dividers.length !== 2) throw Error(row.id);
      const positions = row.dividers;
      if (i >= 5760) {
        if (row.gold.length !== 1 || row.gold[0]!.type !== "address") throw Error(row.id);
        for (const offset of positions)
          if (offset < row.gold[0]!.start || offset >= row.gold[0]!.end) throw Error(row.id);
        continue;
      }
      const baseline = rows[i - (i % 5)]!;
      const sep = Object.values(separators)[i % 5]!;
      if (row.input !== baseline.input.replaceAll(" / ", sep)) throw Error(row.id);
      if (JSON.stringify(row.gold) !== JSON.stringify(baseline.gold)) throw Error(row.id);
      if (JSON.stringify(row.controls) !== JSON.stringify(baseline.controls)) throw Error(row.id);
      for (const at of positions) if (row.input[at] !== sep[1]) throw Error(row.id);
    }
    expect(shared).toBe(split === "development" ? 144 : 0);
  }
});

import { classifySwap, separatorMasks } from "../scripts/studies/separator-study.ts";

it("removes separator padding and preserves adjacent UTF-16 units", () => {
  const row = separatorCases("development")[0]!;
  const bits = row.input.replaceAll(" / ", "111").replace(/[^1]/g, "0");
  expect(separatorMasks(row, bits)).toEqual({ full: bits, cells: "0".repeat(bits.length - 6) });
  const edge = "0".repeat(row.dividers[0]! - 2) + "1";
  expect(separatorMasks(row, edge.padEnd(bits.length, "0")).cells).toContain("1");
});

it("distinguishes sufficient interventions from joint changes and cancellations", () => {
  expect(classifySwap("00", "11", "00", "11")).toBe("predictionsOnly");
  expect(classifySwap("00", "11", "11", "00")).toBe("textOnly");
  expect(classifySwap("00", "11", "11", "11")).toBe("either");
  expect(classifySwap("00", "11", "01", "10")).toBe("joint");
  expect(classifySwap("00", "00", "00", "01")).toBe("cancellation");
  expect(classifySwap("00", "00", "00", "00")).toBe("stable");
});

import { listControls } from "../scripts/studies/list-controls.ts";

it("marks separators inside a single compound business or address", () => {
  const unique = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    for (const row of listControls(split)) {
      unique.add(row.input);
      const mark = row.gold[0]!;
      const value = row.input.slice(mark.start, mark.end);
      if (value.includes('"') || value.match(/ [/·-] /gu)?.length !== 2) throw Error(row.id);
    }
  }
  expect(unique.size).toBe(576);
});
