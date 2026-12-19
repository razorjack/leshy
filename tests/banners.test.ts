import { expect, it } from "vite-plus/test";
import { bannerCases } from "../scripts/studies/banners.ts";

it("pairs full heading references with shared surnames and assignment syntax in either order", () => {
  const seen = new Set<string>();
  for (const role of ["person", "technical", "key"] as const) {
    const rows = bannerCases(role);
    expect(rows.length).toBe(432);
    for (const row of rows) {
      const { input, controls, gold, id } = row;
      if (seen.has(input)) throw Error(id);
      seen.add(input);
      const name = input.match(/full_name="([^"]+)"/)?.[1]?.toLowerCase();
      if (!name || gold.length + controls.length !== 2) throw Error(id);
      if (!gold.every((mark) => input.slice(mark.start, mark.end).toLowerCase() === name))
        throw Error(id);
      if (role === "person") continue;
      const control = controls[0]!;
      const text = input.slice(control.start, control.end).toLowerCase();
      if ((role === "key") !== (text === name) || text.split(" ")[1] !== name.split(" ")[1])
        throw Error(id);
    }
  }
});
