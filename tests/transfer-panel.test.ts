import { expect, it } from "vite-plus/test";
import { renderPanel } from "../scripts/studies/transfer-panel.ts";
import { unstyled } from "../src/core/detect/terminal.ts";

const item = {
  id: "example-1",
  family: "chat",
  positive: "🌲 {{person|Ana Ilha}}\n{{org|Pine Lake}} / {{person|Ana Ilha}}",
  clean: "🌲 {{tech|Show Logs}}\n{{tech|Queue Manager}} / {{tech|Show Logs}}",
};
it("crosses layout and position without changing the visible record or source marks", () => {
  const rows = renderPanel([item]);
  expect(rows).toHaveLength(18);
  expect(new Set(rows.map((r) => r.id)).size).toBe(18);
  for (const [i, row] of rows.entries()) {
    expect(unstyled(row.input)).toEqual(rows[i - (i % 3)]!.input);
    const marks = row.gold.map((m) => row.input.slice(m.start, m.end));
    expect(marks).toEqual(row.id.includes("/clean/") ? [] : ["Ana Ilha", "Pine Lake", "Ana Ilha"]);
  }
});

it("rejects mixed roles, missing markers and duplicate source instances", () => {
  expect(() => renderPanel([item, item])).toThrow("Duplicate");
  expect(() => renderPanel([{ ...item, clean: item.positive }])).toThrow("role");
  expect(() => renderPanel([{ ...item, positive: "plain" }])).toThrow("annotations");
});
