import { expect, it } from "vite-plus/test";
import { nodeRecords } from "../scripts/studies/node-records.ts";
import { printedReport, layerIssue } from "../scripts/studies/node-score.ts";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const rows = nodeRecords("development");
const config = resolveConfig();

it("detects damage inside a valid JSON envelope, including loss of a record key", () => {
  const row = rows.find((item) => item.format === "wrapped2")!;
  const wrap = (text: string) => JSON.stringify({ payload: JSON.stringify({ payload: text }) });
  expect(layerIssue(row, row.input)).toBeUndefined();
  expect(layerIssue(row, wrap("[}"))).toBe("syntax");
  expect(layerIssue(row, wrap("[{}]"))).toBe("schema");
  expect(layerIssue(row, JSON.stringify({ payload: [] }))).toBe("schema");
});

it("distinguishes renamed envelope keys from invalid JSON", () => {
  const row = rows.find((item) => item.format === "table-json")!;
  expect(layerIssue(row, row.input.replace('"event":', '"changed":'))).toBe("schema");
  expect(layerIssue(row, row.input.slice(0, -1))).toBe("syntax");
  expect(layerIssue(row, row.input)).toBeUndefined();
});

it("counts complete, partial and untouched cells using original offsets", async () => {
  const row = rows[0]!;
  const untouched = { output: row.input, replacements: [], leftovers: [] };
  const out = await scrub(row.input, { config });
  const part = row.gold[0]!;
  const changed = {
    ...out,
    replacements: out.replacements.map((edit) =>
      edit.sourceStart === part.start ? { ...edit, sourceStart: edit.sourceStart + 1 } : edit,
    ),
  };
  const report = printedReport();
  report.record(row, untouched, changed);
  const summary = report.summary().json!;
  expect(summary.before.kinds.person!.missed).toBe(1);
  expect(summary.after.kinds.person!.partial).toBe(1);
  expect(summary.after.kinds.email!.full).toBe(1);
  expect(summary.after.violations).toBe(1);
});

it("requires the compact version of the same incident before comparing pseudonyms", async () => {
  const row = rows[1]!;
  const report = printedReport();
  const out = await scrub(row.input, { config });
  expect(() => report.record(row, out, out)).toThrow("Missing compact JSON");
  const base = await scrub(rows[0]!.input, { config });
  report.record(rows[0]!, base, base);
  report.record(row, out, out);
  expect(report.summary().wrapped1!.before.kinds.email).toMatchObject({
    comparable: 1,
    sameFake: 1,
  });
});
