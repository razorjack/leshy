import { expect, it } from "vite-plus/test";
import { evidence, resetProbe } from "../scripts/studies/transfer-trace.ts";
import { modelView } from "../scripts/studies/style-projection.ts";
import { desktopNym } from "../scripts/studies/nym-config.ts";
import type { Span } from "../src/core/types.ts";

it("measures source evidence across a union and ignores punctuation and partial scalars", () => {
  const name = "A-𐐀";
  const mark = { start: 0, end: 4, type: "person" };
  const a = { start: 0, end: 1 };
  const b = { start: 2, end: 4 };
  expect(evidence(name, mark, [a, b])).toBe("covered");
  expect(evidence(name, mark, [a, a])).toBe("partial");
  expect(evidence(name, mark, [{ start: 1, end: 3 }])).toBe("whole");
});

it("tests the bracket only in overlapping predictions that cross a style command", () => {
  const input = "\x1b[34mMalin Bergström\x1b[0m »";
  const view = modelView(input);
  const mark = { start: 5, end: 20, type: "person" };
  const row = { input, id: "probe", format: "target", gold: [mark] };
  const person = (text: string): Span =>
    view.project({
      text,
      start: 0,
      end: text.length,
      score: 0.99,
      type: "person",
      detector: "person",
      source: "semantic",
    });
  const { config } = desktopNym({});
  expect(resetProbe(config, row, mark, [person("Malin Bergström")])).toEqual({
    crossing: false,
    restored: false,
  });
  expect(resetProbe(config, row, mark, [person("Malin Bergström »")])).toEqual({
    crossing: true,
    restored: true,
  });
});
