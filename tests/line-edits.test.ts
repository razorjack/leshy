import { expect, it } from "vite-plus/test";
import { unstyled } from "../src/core/detect/terminal.ts";
import { lineEdits, lineRevisions } from "../scripts/studies/line-edits.ts";
import { linesForReading } from "../scripts/studies/local-reading.ts";

it("moves only the eligibility boundary and holds target position and revision schedule fixed", () => {
  const rows = lineEdits();
  const length = lineRevisions.length;
  expect(rows).toHaveLength(480);
  for (const [i, row] of rows.entries()) {
    const step = i % length;
    const series = i - step;
    const eighth = row.id.includes("/eighth/");
    const paired = rows[eighth ? i + length : i - length]!;
    expect(paired.input.toLowerCase()).toBe(row.input.toLowerCase());
    expect(paired.gold).toEqual(row.gold);
    expect(row.format).toBe(lineRevisions[step]);
    const lines = linesForReading(unstyled(row.input));
    expect(lines).toHaveLength(8);
    expect(lines.at(-1)!.text.includes("» pending")).toBe(eighth);
    if (row.format === "undo") expect(row.input).toBe(rows[series]!.input);
    if (!step) continue;
    const prev = linesForReading(unstyled(rows[i - 1]!.input));
    const differences = lines.filter((line, j) => line.text !== prev[j]!.text);
    expect(differences).toHaveLength([0, 0, 1, 8, 8][step]!);
  }
});
