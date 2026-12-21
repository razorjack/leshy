import { expect, it } from "vite-plus/test";
import { contextCases } from "../scripts/studies/context-panel.ts";
import { digest } from "../scripts/climb/score.ts";

it("keeps context swaps and placements paired at the same length", () => {
  const panels = [contextCases("pilot"), contextCases("transfer")];
  expect(panels.map((rows) => digest(rows))).toEqual([
    "446455a2c9a3ac3b48c036fb07108811d56e12b49fe645cd20ba65ad6d103760",
    "35a1882ed0ee139b043cceeba6967c4cdecf706817d5da6fad6b2d1550390ccc",
  ]);
  const inputs = new Set<string>();
  for (const rows of panels) {
    const lengths = new Map<string, number>();
    const values = new Set<string>();
    for (const { id, input, format, gold } of rows) {
      inputs.add(input);
      const key = id.split("/").slice(0, 4).join("/") + "/" + format.split("-")[0];
      if (lengths.has(key) && lengths.get(key) !== input.length) throw Error(id);
      lengths.set(key, input.length);
      for (const m of gold) values.add(input.slice(m.start, m.end));
    }
    expect(values.size).toBe(32);
    expect(rows.filter((r) => r.gold.length === 0)).toHaveLength(4864);
  }
  expect(inputs.size).toBe(19456);
});
