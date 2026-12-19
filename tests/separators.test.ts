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
