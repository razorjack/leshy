import { expect, it } from "vite-plus/test";
import { paintedCases } from "../scripts/studies/painted.ts";
import { digest } from "../scripts/climb/score.ts";
import { recoverStyle } from "../scripts/studies/style-name.ts";
import type { Span } from "../src/core/types.ts";
const predict = (input: string, part: string) => {
  const start = input.indexOf(part);
  const proposal: Span = {
    type: "person",
    detector: "person",
    source: "semantic",
    start,
    end: start + part.length,
    text: part,
    score: 0.89,
  };
  return recoverStyle(input, [proposal], "any");
};
it("only supplements a complete first word between actual style commands", () => {
  const input = "by \x1b[34mAna Stone\x1b[39m";
  expect(predict(input, "[34mAna")[1]).toMatchObject({ start: 8, end: 17, text: "Ana Stone" });
  expect(predict(input, "[34mAn")).toHaveLength(1);
  expect(predict(input + "Suffix", "[34mAna")).toHaveLength(1);
  expect(predict(input.replace("by ", "key_"), "[34mAna")).toHaveLength(1);
  expect(predict(input.replace("39m", "1J"), "[34mAna")).toHaveLength(1);
  expect(predict(input.replaceAll("\x1b", ""), "[34mAna")).toHaveLength(1);
});
it("freezes the Node color examples, technical controls and literal brackets", () => {
  const rows = paintedCases();
  expect(new Set(rows.map((r) => r.input)).size).toBe(3072);
  expect(digest(rows)).toBe("41c46d2ba9edb3415d6c161ff4be075366baa8ff0a0e88d37927a997079dfdb9");
});
