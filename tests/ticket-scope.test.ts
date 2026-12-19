import { expect, it } from "vite-plus/test";
import { tickets } from "../scripts/studies/ticket-scope.ts";

const rows = tickets();

it("pairs matching and unrelated evidence while leaving the target ticket unchanged", () => {
  expect(rows).toHaveLength(18432);
  expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  for (let index = 0; index < rows.length; index += 2) {
    const matched = rows[index]!,
      other = rows[index + 1]!;
    if (!matched.matched || other.matched || matched.alias !== other.alias) throw Error(matched.id);
    const withoutField = (row: typeof matched) =>
      row.input.slice(0, row.declaration.start) + row.input.slice(row.declaration.end);
    if (withoutField(matched) !== withoutField(other)) throw Error(matched.id);
  }
});

it("keeps all declarations and the target whole on opposite sides of the cut", () => {
  const layouts = new Set<string>();
  for (const row of rows) {
    const { input, target, declaration, local, cut, alias } = row;
    const value = input.slice(declaration.start, declaration.end);
    if (row.matched !== value.includes(alias)) throw Error(row.id);
    if (input.slice(target.start, target.end) !== alias) throw Error(row.id);
    if (
      row.first
        ? declaration.end > cut || target.start < cut
        : target.end > cut || declaration.start < cut
    )
      throw Error(row.id);
    if (Boolean(local) !== (row.relation === "competing")) throw Error(row.id);
    if (local) {
      const owner = input.slice(local.start, local.end);
      if (
        !owner.includes(alias) ||
        owner === value ||
        local.end > target.start ||
        local.start < cut !== target.start < cut
      )
        throw Error(row.id);
    }
    layouts.add([row.family, row.gap, row.relation, row.layout, row.first].join("/"));
  }
  expect(layouts.size).toBe(3 * 4 * 4 * 6 * 2);
});
