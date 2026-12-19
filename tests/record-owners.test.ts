import { expect, it } from "vite-plus/test";
import { ownerRows } from "../scripts/studies/record-owners.ts";

it("preserves the local owner and target when the other record moves or changes", () => {
  const rows = ownerRows();
  expect(rows).toHaveLength(5760);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  for (const row of rows) {
    const text = (range: typeof row.local) => row.input.slice(range.start, range.end);
    const name = text(row.local).split(" ");
    const other = text(row.remote).split(" ");
    const word = text(row.target);
    if (
      name[row.part === "first" ? 0 : 1] !== word ||
      (row.relation === "shared") !== other.includes(word)
    )
      throw Error(row.id);
    if (
      row.local.end > row.target.start ||
      row.remote.end < row.local.start !== (row.order === "before")
    )
      throw Error(row.id);
    if (row.layout === "json") row.input.split("\n").forEach((line) => JSON.parse(line));
  }
});
