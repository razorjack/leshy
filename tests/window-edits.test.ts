import { it, expect } from "vite-plus/test";
import { windowEdits, positions } from "../scripts/studies/window-edits.ts";
import { WordSplitter } from "../src/core/detect/semantic/gliner/processor.ts";

it("moves the same value by precisely one model word or leaves its position fixed", () => {
  const splitter = new WordSplitter();
  const runs = [...windowEdits(1)];
  expect(runs).toHaveLength(positions.length * 15);
  for (const { base, recase, insert, position } of runs) {
    expect(insert.input).toBe("+" + base.input);
    expect(recase.input).toBe("iNFO" + base.input.slice(4));
    for (const row of [base, recase, insert]) {
      const tokens = Array.from(splitter.split(row.input));
      expect(tokens.length).toBeGreaterThan(300);
      expect(tokens.length).toBeLessThan(460);
      const span = row.gold[0];
      if (!span) continue;
      expect(tokens[position + Number(row === insert)]![1]).toBe(span.start);
      expect(row.input.slice(span.start, span.end)).toBe(
        base.input.slice(base.gold[0]!.start, base.gold[0]!.end),
      );
    }
  }
});
