import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { extensionCases } from "../scripts/studies/extension-cases.ts";

const read = (file: string) => readFileSync("docs/research/extension/" + file, "utf8").trim();
const rows = (panel: string) => {
  const [header, ...lines] = read(panel + ".csv").split("\n");
  const fields = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    expect(values).toHaveLength(fields.length);
    return Object.fromEntries(fields.map((key, index) => [key, values[index]!]));
  });
};

it("reconciles expansion counts across formats, roles and both salts", () => {
  const trace = rows("trace");
  const expanded = rows("expanded");
  for (const author of ["incidents", "clients"]) {
    const entries = rows(author);
    const totals = entries.filter((row) => row.format === "all");
    expect(totals.map((row) => row.salt)).toEqual(["0", "1"]);
    const positive = trace.find((row) => row.panel === author && row.role === "positive")!;
    const control = trace.find((row) => row.panel === author && row.role === "control")!;
    const details = expanded.filter((row) => row.panel === author);
    for (const total of totals) {
      const formats = entries.filter((row) => row.salt === total.salt && row.format !== "all");
      expect(new Set(formats.map((row) => row.format)).size).toBe(7);
      for (const [field, value] of Object.entries(total)) {
        if (
          ["salt", "format", "frames", "names", "repairedFrames", "repairedNames"].includes(field)
        )
          continue;
        expect(formats.reduce((n, row) => n + Number(row[field]), 0)).toBe(Number(value));
      }
      expect(total).toMatchObject({
        docs: "5952",
        partial: positive.partial,
        repaired: positive.expanded,
        damagedControls: control.expanded,
        newAlarm: "0",
        lost: "0",
        wrongFake: "0",
      });
      expect(details).toHaveLength(Number(total.expanded));
      expect(details.filter((row) => row.id!.includes("/positive/"))).toHaveLength(
        Number(total.repaired),
      );
    }
  }
  const pair = expanded.filter((row) => row.id!.startsWith("rollout-event/7/"));
  expect(pair.map((row) => row.id)).toEqual([
    "rollout-event/7/positive/prefix",
    "rollout-event/7/control/prefix",
  ]);
  expect(Number(pair[0]!.score)).toBeLessThan(Number(pair[1]!.score));
});

it("keeps historical person and organization expansions separate from fresh evidence", () => {
  const old = ["old-independent", "old-sealed", "old-shift-short"].flatMap(rows);
  for (const salt of ["0", "1"]) {
    const sum = (key: string) =>
      old.filter((row) => row.salt === salt).reduce((n, row) => n + Number(row[key]), 0);
    expect([sum("changed"), sum("expanded"), sum("offTarget"), sum("wrongFake")]).toEqual([
      28, 30, 3, 0,
    ]);
  }
});

it("checks both worker passes against the replay digests and changed document counts", () => {
  for (const file of ["historical.json", "fresh.json"]) {
    const report = JSON.parse(read(file)) as {
      panels: { author: string; corpus: string }[];
      passes: {
        mode: string;
        reference: string;
        outputs: string;
        summary: {
          suite: string;
          changed: number;
          mismatches: number;
          unique: number;
        }[];
      }[];
    };
    expect(report.passes.map((pass) => pass.mode)).toEqual(["original", "candidate"]);
    for (const panel of report.panels) {
      if (file === "fresh.json") expect(panel.corpus).toBe(digest(extensionCases(panel.author)));
    }
    for (const pass of report.passes) {
      expect(pass.reference).toMatch(/^[a-f0-9]{64}$/);
      expect(pass.outputs).toBe(pass.reference);
      expect(pass.summary.map((s) => s.suite)).toEqual(report.panels.map((p) => p.author));
      for (const suite of pass.summary) {
        expect(suite.mismatches).toBe(0);
        expect(suite.unique).toBeGreaterThanOrEqual(suite.changed);
        expect(suite.changed).toBe(Number(rows(suite.suite)[0]!.changed));
      }
    }
  }
});
