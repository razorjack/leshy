import { expect, it } from "vite-plus/test";
import { terminalSuffixCases, terminalSymbolCases } from "../scripts/studies/terminal-symbols.ts";

it("varies SGR placement without changing a symbol or its neighboring data", () => {
  const rows = terminalSymbolCases();
  expect(rows.length).toBe(4224);
  expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  const commands = new RegExp("\x1b" + String.raw`\[[\d;]*m`, "g");
  for (const [index, row] of rows.entries()) {
    const plain = rows[index - (index % 4)]!;
    if (row.input.replace(commands, "") !== plain.input || row.input.includes("~"))
      throw new Error(row.id);
    const control = row.controls[0]!;
    const literal = row.input.slice(control.start, control.end);
    if (!literal.includes("::") || literal.includes("\x1b")) throw new Error(row.id);
    for (const mark of row.gold) {
      const expected = plain.gold[0]!;
      if (
        mark.start < control.end ||
        row.input.slice(mark.start, mark.end) !== plain.input.slice(expected.start, expected.end)
      )
        throw new Error(row.id);
    }
  }
});

it("excludes inserted style commands from both halves of a marked value", () => {
  const text = (input: string, spans: { start: number; end: number }[]) =>
    spans.map((span) => input.slice(span.start, span.end)).join("");
  const plain = new Map(terminalSymbolCases().map((row) => [row.id, row]));
  const cases = terminalSuffixCases();
  expect(cases).toHaveLength(71248);
  for (const row of cases) {
    const original = plain.get(row.id.slice(0, row.id.lastIndexOf("/")))!;
    for (const key of ["gold", "controls"] as const) {
      if (text(original.input, original[key]) !== text(row.input, row[key]))
        throw new Error(row.id);
    }
  }
});
