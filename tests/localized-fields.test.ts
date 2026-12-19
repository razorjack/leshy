import { expect, it } from "vite-plus/test";
import { localizedFields } from "../scripts/studies/localized-fields.ts";

it("keeps local label and name variants aligned in UTF-16 source coordinates", () => {
  const a = localizedFields("development"),
    b = localizedFields("transfer");
  const seen = new Set<string>();
  for (const rows of [a, b]) {
    expect(rows).toHaveLength(2880);
    for (const r of rows) {
      const { start, end } = r.gold[0]!,
        next = r.controls[0]!;
      if (
        seen.has(r.id) ||
        !r.input.slice(start, end).includes(" ") ||
        r.input.slice(next.start, next.end) !== "state" ||
        next.start < end
      )
        throw Error(r.id);
      seen.add(r.id);
    }
  }
  const original = new Set(a.map((r) => r.input));
  expect(b.some((r) => original.has(r.input))).toBe(false);
  const controls = localizedFields("controls");
  expect(controls).toHaveLength(100);
  expect(controls.every((r) => !r.gold.length)).toBe(true);
});
