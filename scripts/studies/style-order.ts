/// <reference types="node" />
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import { open, close } from "../edition2/panel/input.ts";
import { inputs } from "../edition2/application.ts";
import { predict } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";
import { budgetCases, loadNym, type BudgetPredictions } from "./budget-capture.ts";

export const pairs = [
  ["1;35", "35;1"],
  ["1;36", "36;1"],
  ["1;31", "31;1"],
  ["1;32", "32;1"],
  ["35", "36"],
] as const;
const dev = budgetCases()
  .filter((r) => r.format === "target")
  .map((r) => ({
    panel: "dev",
    input: r.input,
    clean: r.gold.length === 0,
    marks: r.gold.map((m) => ({ ...m, role: m.type })),
  }));
const targets = inputs().panel.find((p) => p.view === "target")!.rows;
const pub = targets.map((r) => ({
  panel: "public",
  input: r.input,
  clean: r.side === "clean",
  marks: r.marks.filter((m) => m.role !== "tech" && !m.ambiguous),
}));
assert.equal(dev.length, 384);
assert.equal(pub.length, 192);
const crossed = (technical: boolean) =>
  targets.flatMap((source, i) => {
    if (source.side === "clean") return [];
    const row = pub[i]!;
    let input = row.input;
    for (const mark of source.marks) {
      const start = mark.start - open.length;
      assert.equal(input.slice(start, mark.start), open);
      if ((mark.role === "tech") === technical)
        input = input.slice(0, start) + "\x1b[35;1m" + input.slice(mark.start);
    }
    assert.equal(unstyled(input), unstyled(row.input));
    assert.equal(input.length, row.input.length);
    return [{ ...row, input }];
  });
const blocks = ["A", "B", "AA", "AB", "BA", "BB"];
const block = (code: string) => {
  const command = (name: string) => (name === "A" ? open : "\x1b[35;1m");
  return inputs()
    .panel.find((p) => p.view === "block")!
    .rows.map(({ input, side, marks }) => {
      assert(input.startsWith(open) && input.endsWith(close));
      const wrapped = code.split("").map(command);
      const value =
        wrapped[0] + input.slice(open.length, -close.length) + (wrapped[1] ?? "") + close;
      assert.equal(unstyled(value), unstyled(input));
      return {
        input: value,
        clean: side === "clean",
        panel: "public",
        marks: marks.filter((m) => m.role !== "tech" && !m.ambiguous),
      };
    });
};
export const variant = (parameters: string) => {
  if (blocks.includes(parameters)) return block(parameters);
  if (parameters === "technical" || parameters === "sensitive")
    return crossed(parameters === "technical");
  return [...dev, ...pub].map((row) => {
    const original = row.panel === "dev" ? "\x1b[36m" : "\x1b[1;35m";
    const replacement = "\x1b[" + parameters + "m";
    const input = row.input.replaceAll(original, replacement);
    assert.equal(unstyled(input), unstyled(row.input));
    assert.equal(styles(row.input).replaceAll(original, replacement), styles(input));
    assert(row.input.includes(original));
    const marks = row.marks.map((m) => {
      const count = row.input.slice(0, m.start).split(original).length - 1;
      const shift = count * (replacement.length - original.length);
      const start = m.start + shift,
        end = m.end + shift;
      assert.equal(input.slice(start, end), row.input.slice(m.start, m.end));
      return { start, end, role: m.role };
    });
    assert.equal(marks.length === 0, row.clean);
    return { input, marks, panel: row.panel, clean: row.clean };
  });
};
export interface Observed extends BudgetPredictions {
  glinerShapes: number[][];
  nymShapes: number[][];
  glinerIds?: number[][];
  nymIds?: number[][];
}
export const filename = (dir: string, code: string) =>
  dir + "/style-" + code.replace(";", "-") + ".json";
if (import.meta.main) {
  const [dir] = process.argv.slice(2);
  assert(dir);
  const glinerShapes: number[][] = [],
    nymShapes: number[][] = [];
  const glinerIds: number[][] = [],
    nymIds: number[][] = [];
  const gliner = await loadPaired((s, ids) => {
    glinerShapes.push(s);
    glinerIds.push(ids);
  });
  const nym = await loadNym((s, ids) => {
    nymShapes.push(s);
    nymIds.push(ids);
  });
  try {
    const suites: Record<string, string[]> = {
      crossed: ["technical", "sensitive"],
      blocks,
      order: pairs.flat(),
    };
    const codes = suites[process.argv[3] ?? "order"];
    assert(codes);
    for (const code of codes) {
      const rows = variant(code);
      const data: Observed[] = [];
      for (const row of rows) {
        const { original, aligned, windows } = await gliner.pair(row.input);
        const entries = await predict(row.input, nym.infer);
        assert(entries && glinerShapes.length > 0 && nymShapes.length > 0);
        const record: Observed = {
          original,
          aligned,
          nym: entries,
          windows: digest(windows),
          glinerShapes: glinerShapes.splice(0),
          nymShapes: nymShapes.splice(0),
        };
        if (blocks.includes(code)) {
          record.glinerIds = glinerIds.slice();
          record.nymIds = nymIds.slice();
        }
        data.push(record);
        glinerIds.length = 0;
        nymIds.length = 0;
      }
      const batch = { data, corpus: digest(rows), hash: digest(data) };
      writeFileSync(filename(dir, code), JSON.stringify(batch), { flag: "wx" });
      console.log(code, batch.corpus, batch.hash);
    }
  } finally {
    await nym.release();
    await gliner.release();
  }
}
