import { expect, it } from "vite-plus/test";
import { bundleCases, bundleReport } from "../scripts/studies/bundles.ts";

it("keeps the same marked text and control in both orders", () => {
  const rows = bundleCases();
  expect(rows.length).toBe(1220);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  const items = new Map(rows.map((row) => [row.id, row]));
  const mixed = rows.filter((row) => row.controls.length);
  expect(mixed.length).toBe(800);
  for (const row of mixed) {
    const [, control, , data] = row.id.split("/");
    const message = items.get("control/" + control)!;
    const single = items.get("data/" + data)!;
    const mark = single.gold[0]!;
    const pair = row.gold[0]!;
    const label = row.controls[0]!;
    if (
      row.input.slice(label.start, label.end) !== message.input ||
      row.input.slice(pair.start, pair.end) !== single.input.slice(mark.start, mark.end) ||
      pair.type !== mark.type ||
      pair.start < 0 ||
      row.input.includes("~")
    )
      throw new Error(row.id);
  }
});

it("counts a control hit and opposing coverage changes at the same time", () => {
  const rows = bundleCases();
  const study = bundleReport();
  const data = rows.find((row) => row.id === "data/0")!;
  const pair = rows.find((row) => row.id === "control-first/0/data/0")!;
  expect(() => study.record(pair, [])).toThrow("Missing isolated");
  study.record(rows[0]!, []);
  const single = data.gold[0]!;
  study.record(data, [{ sourceStart: single.start, sourceEnd: single.end - 1 }]);
  const mark = pair.gold[0]!;
  study.record(pair, [
    { sourceStart: 0, sourceEnd: 1 },
    { sourceStart: mark.start + 1, sourceEnd: mark.end },
  ]);
  expect(study.summary()).toMatchObject({
    mixed: 1,
    newControlHits: 1,
    lost: 1,
    gained: 1,
    losses: 1,
    gains: 1,
  });
});
