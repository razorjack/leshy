import { expect, it } from "vite-plus/test";
import { editCases, editReport, revisions } from "../scripts/studies/worker-edits.ts";
import { WordSplitter } from "../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../src/core/detect/semantic/repeatedLines.ts";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

it("keeps the edited prefix outside every desktop window containing a target", () => {
  const split = new WordSplitter();
  const rows = editCases();
  expect(rows).toHaveLength(576);
  for (const [index, row] of rows.entries()) {
    const original = rows[index - (index % Object.keys(revisions).length)]!;
    if (
      original.input.slice(original.input.indexOf("\n")) !==
      row.input.slice(row.input.indexOf("\n"))
    )
      throw Error(row.id);
    if (row.format !== "width" && row.input.length !== original.input.length) throw Error(row.id);
    if (row.input !== condense(row.input).text) throw Error(row.id);
    const target = row.gold[Math.floor(row.gold.length / 2)]!;
    const shift = ({ one: 1, nine: 9 } as Record<string, number>)[row.format] ?? 0;
    const tokens = Array.from(split.split(row.input));
    const position = Number(row.id.split("/")[1]) + shift;
    if (position < 250 || tokens[position]?.[1] !== target.start || tokens.length < 700)
      throw Error(row.id);
    if (row.format === "undo" && row.input !== original.input) throw Error(row.id);
  }
});

it("compares masks relative to the unchanged target and checks undo separately", async () => {
  const rows = editCases().slice(0, 6);
  const config = resolveConfig();
  const results = await Promise.all(
    rows.map((row) =>
      scrub(row.input, {
        config,
        semantic: async () =>
          row.format === "one"
            ? []
            : row.gold.map((g) => ({
                ...g,
                type: "person" as const,
                source: "semantic" as const,
                score: 1,
                detector: "person",
                text: row.input.slice(g.start, g.end),
              })),
      }),
    ),
  );
  const report = editReport(rows, results);
  expect(report.undoDifferences).toBe(0);
  expect(report.groups["width/all"]).toMatchObject({ mappingChanges: 0, maskChanges: 0, full: 1 });
  expect(report.groups["one/all"]).toMatchObject({ lost: 1, newMiss: 1 });
});
