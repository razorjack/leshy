import { expect, it } from "vite-plus/test";
import { scriptReferences } from "../scripts/studies/script-references.ts";
import { scriptReport, scriptChanges } from "../scripts/studies/script-score.ts";

it("marks a whole component and includes NFD only if the underlying string changes", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "transfer"] as const) {
    const rows = scriptReferences(split);
    const report = scriptReport();
    for (const row of rows) {
      const parts = row.id.split("/");
      const name = row.gold.find((r) => row.input.slice(r.start, r.end).includes(" "))!;
      const word = row.controls[0] ?? row.gold.find((r) => r !== name)!;
      const field = row.input.slice(name.start, name.end);
      const term = row.input.slice(word.start, word.end);
      if (field.split(" ")[Number(parts[4])] !== term.normalize("NFC")) throw new Error(row.id);
      if (parts[7] === "NFD" && term.normalize("NFC") === term) throw new Error(row.id);
      if (inputs.has(row.input)) throw new Error("Duplicate " + row.id);
      inputs.add(row.input);
      report.record(
        row,
        row.gold.map(({ start, end }) => ({
          sourceStart: start,
          sourceEnd: end,
          fake: start === name.start ? "a b" : ["a", "b"][Number(parts[4])]!,
        })),
      );
    }
    const totals = report.groups.all!;
    expect(totals).toMatchObject({
      documents: rows.length,
      incompleteDeclarations: 0,
      splitClusters: 0,
      missed: 0,
      partial: 0,
      sameWord: totals.references,
      touched: 0,
    });
  }
  expect(inputs.size).toBe(9800);
});

it("counts an orphan combining mark separately from an entirely missed reference", () => {
  const row = scriptReferences("explore")[0]!;
  const mark = row.gold[1]!;
  const report = scriptReport();
  report.record(row, [{ sourceStart: mark.start, sourceEnd: mark.start + 1, fake: "A" }]);
  report.record(row, []);
  expect(report.groups.all).toMatchObject({ partial: 1, missed: 1, splitClusters: 1 });
});

it("distinguishes finishing one damaged grapheme from touching another character", () => {
  const row = scriptReferences("explore").find((item) => item.controls.length)!;
  const { start, end } = row.controls[0]!;
  const edits = (offset: number) => [{ sourceStart: start, sourceEnd: offset, fake: "A" }];
  const changes = scriptChanges();
  changes.record(row, edits(start + 1), edits(start + 2));
  expect(changes.counts).toMatchObject({ newControlClusters: 0, repairedDocuments: 1 });
  changes.record(row, edits(start + 2), edits(end));
  expect(changes.counts.newControlClusters).toBe(1);
});
