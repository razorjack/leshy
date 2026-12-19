import { expect, it } from "vite-plus/test";
import { nodeRecords } from "../scripts/studies/node-records.ts";

const rows = [...nodeRecords("development"), ...nodeRecords("transfer")];
it("prints distinct records with non-overlapping annotations across formats", () => {
  expect(rows.length).toBe(4480);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  for (const row of rows) {
    const count = Number(row.id.split("/")[2]);
    if (
      row.gold.length !== (row.id.includes("/clean/") ? 0 : 4 * count) ||
      row.controls.length !== count * 2
    )
      throw Error(row.id);
    const ranges = [...row.gold, ...row.controls];
    for (const [i, range] of ranges.sort((a, b) => a.start - b.start).entries()) {
      if (
        range.end <= range.start ||
        range.start < (ranges[i - 1]?.end ?? 0) ||
        range.end > row.input.length
      )
        throw Error(row.id);
    }
  }
});

it("recovers every nested JSON layer and keeps color escapes outside the marked cells", () => {
  for (const row of rows) {
    if (row.format.startsWith("wrapped")) {
      let value = JSON.parse(row.input);
      for (let i = Number(row.format.at(-1)); i > 0; i--) value = JSON.parse(value.payload);
      if (!Array.isArray(value) || value.length !== Number(row.id.split("/")[2]))
        throw Error(row.id);
    }
    if (row.format === "table-color" && !row.input.includes("\x1b[32m")) throw Error(row.id);
    if (row.format.startsWith("table"))
      for (const range of [...row.gold, ...row.controls]) {
        const value = row.input.slice(range.start, range.end);
        if (value.includes("\x1b") || value.includes("│")) throw Error(row.id);
      }
  }
});
