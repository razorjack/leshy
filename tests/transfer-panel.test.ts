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

it("counts a repeated identity once by value but at each occurrence and rendering", async () => {
  const { comparePanel } = await import("../scripts/studies/transfer-report.ts");
  const { desktopOutcome } = await import("../scripts/studies/desktop-choice.ts");
  const { digest } = await import("../scripts/climb/score.ts");
  const { resolveConfig } = await import("../src/core/config.ts");
  const { scrub } = await import("../src/core/engine.ts");
  const rows = renderPanel([item]);
  const records = rows.map((row) =>
    desktopOutcome(row, { output: row.input, replacements: [], leftovers: [] }),
  );
  const left = { suite: "sample", corpus: digest(rows), records, model: "original", outputs: "" };
  const config = resolveConfig({}, { redact: ["Ana Ilha"] });
  const right = {
    ...left,
    model: "edited",
    records: await Promise.all(
      rows.map(async (row) => desktopOutcome(row, await scrub(row.input, { config }))),
    ),
  };
  const all = comparePanel(rows, left, right).find((row) => row.group === "all")!;
  expect(all).toMatchObject({
    incidents: 1,
    persons: 18,
    organizations: 9,
    multiwordPeople: 18,
    wholeBetter: 1,
    unsafeBetter: 0,
    recoveredWhole: 18,
  });
  expect(all).toHaveProperty("beforeWholeValues", 2);
  expect(all).toHaveProperty("afterPersonWithWord", 0);
  expect(all).toHaveProperty("afterOrgWithWord", 9);
  expect(() => comparePanel(rows, left, { ...right, records: [] })).toThrow("unpaired");
});

it("reproduces the frozen independent panel without leaking highlights into the source", async () => {
  const { transferPanel } = await import("../scripts/studies/transfer-panel.ts");
  const { digest } = await import("../scripts/climb/score.ts");
  const rows = transferPanel();
  expect(digest(rows)).toBe("1af03e068ace2365c69f3657d080d2048558a515f135d59bbb1fcfb6b74e83c0");
  expect(new Set(rows.map((r) => r.input)).size).toBe(1728);
  expect(rows.flatMap((r) => r.gold)).toHaveLength(2061);
  expect(rows.every((r, i) => unstyled(r.input) === rows[i - (i % 3)]!.input)).toBe(true);
});

it("distinguishes a persistent miss from changes of position and style", async () => {
  const { stability } = await import("../scripts/studies/transfer-stability.ts");
  const { desktopOutcome } = await import("../scripts/studies/desktop-choice.ts");
  const { digest } = await import("../scripts/climb/score.ts");
  const rows = renderPanel([item]);
  const records = rows.map((row) =>
    desktopOutcome(row, { output: row.input, replacements: [], leftovers: [] }),
  );
  const left = { suite: "sample", corpus: digest(rows), records, model: "original", outputs: "" };
  const right = {
    ...left,
    model: "edited",
    records: records.map((record, i) => {
      const row = rows[i]!;
      if (!row.gold.length) return record;
      const wholeIndexes = [1];
      if (row.format === "block") wholeIndexes.push(0);
      if (row.id.includes("/late/")) wholeIndexes.push(2);
      return { ...record, wholeIndexes, whole: wholeIndexes.length };
    }),
  };
  const [people, companies, names] = stability(rows, left, right);
  expect(people).toMatchObject({
    total: 2,
    beforeAlwaysWhole: 2,
    afterSometimesWhole: 2,
    afterStyle: 1,
    afterPosition: 1,
  });
  expect(companies).toMatchObject({ total: 1, bothAlwaysWhole: 1 });
  expect(names).toMatchObject({
    total: 1,
    beforeAlwaysWhole: 1,
    afterSometimesWhole: 1,
    afterStyle: 1,
    afterPosition: 1,
  });
});

it("compares visible positions and repeated mentions after removing only style commands", async () => {
  const { styleEffect } = await import("../scripts/studies/transfer-style.ts");
  const { desktopOutcome } = await import("../scripts/studies/desktop-choice.ts");
  const { digest } = await import("../scripts/climb/score.ts");
  const { resolveConfig } = await import("../src/core/config.ts");
  const { scrub } = await import("../src/core/engine.ts");
  const rows = renderPanel([item]);
  const config = resolveConfig({}, { redact: ["Ana Ilha"] });
  const records = await Promise.all(
    rows.map(async (row) => {
      if (row.format === "block")
        return desktopOutcome(row, { output: row.input, replacements: [], leftovers: [] });
      return desktopOutcome(row, await scrub(row.input, { config }));
    }),
  );
  const pass = { suite: "sample", corpus: digest(rows), records, model: "example", outputs: "" };
  const [block, target] = styleEffect(rows, pass);
  expect(block).toMatchObject({ coveredWhole: 6, lost: 48, changedMask: 3 });
  expect(target).toMatchObject({ coveredCovered: 6, lost: 0, gained: 0, changedMask: 0 });
  const shuffled = rows.slice().reverse();
  expect(() => styleEffect(shuffled, { ...pass, corpus: digest(shuffled) })).toThrow("style");
});
