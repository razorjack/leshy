import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { readPanel, render, strip, views, type Incident } from "../scripts/edition2/panel/input.ts";
import { score, delta, state, type Pair } from "../scripts/edition2/panel/score.ts";
import { aggregate } from "../scripts/edition2/panel/aggregate.ts";

const item: Incident = {
  id: "z01",
  locale: "en",
  family: 2,
  note: "ambiguous",
  positive: "🪵 {{tech:t1|save}} {{person:p1|A-𐐀}} {{person:p1|A-𐐀}} {{org:o1?|Ex}}",
  clean: "🪵 {{tech:t1|save}} file",
};
const row = render(item, "positive", "plain"),
  clean = render(item, "clean", "plain");
const a = row.marks[1]!,
  b = row.marks[2]!;
const edit = (m: typeof a, fake: string) => ({ sourceStart: m.start, sourceEnd: m.end, fake });
const control = score(clean, [], [], clean.input);
it("renders colors and placements without changing the source values", () => {
  for (const view of views) {
    const sample = render(item, "positive", view);
    expect(strip(sample.input)).toContain(row.input);
    expect(sample.marks.map((m) => sample.input.slice(m.start, m.end))).toEqual([
      "save",
      "A-𐐀",
      "A-𐐀",
      "Ex",
    ]);
  }
  for (const clean of [
    "{{person:p1|Name}}",
    "{{tech:t1|Key}}\x1b",
    "{{tech:t1|Key}}\uD800",
    "{{bad:x1|bad}} {{tech:t1|Key}}",
  ])
    expect(() => render({ ...item, clean }, "clean", "plain")).toThrow();
});
it("counts letters including astral ones, not punctuation or half a surrogate", () => {
  const result = score(
    row,
    [{ start: a.start + 1, end: a.end - 1 }],
    [edit(a, "F"), edit(b, "G")],
    "F G Ex",
  );
  expect(result.targets[0]).toMatchObject({ before: "00", after: "11", literal: false });
  expect(result.targets[2]).toMatchObject({ ambiguous: true, literal: true });
  expect(result).toMatchObject({ eligible: 1, inconsistent: 1, repeats: 1, extra: 0 });
  expect(delta("101", "011")).toEqual({ gained: 1, lost: 1 });
  expect(["00", "01", "11"].map(state)).toEqual([0, 1, 2]);
  const styled = render(item, "positive", "target");
  const all = score(
    styled,
    [],
    [{ sourceStart: 0, sourceEnd: styled.input.length, fake: "Q" }],
    "Q",
  );
  expect(all.damaged).toBe(1);
  expect(all.extra).toBe(row.input.length - 2 * 4 - 2);
});
it("separates mixed flips and missing requests from successes", () => {
  const left: Pair = { positive: score(row, [b], [edit(a, "A")], "other"), clean: control };
  const right: Pair = { positive: score(row, [], [edit(b, "B")], "other"), clean: control };
  const failed: Pair = {
    positive: { failure: "alignment", omitted: 2 },
    clean: { failure: "length", omitted: 0 },
  };
  const result = aggregate([item, { ...item, id: "x02" }], {
    "gliner-x-small": { plain: [left, left] },
    "nym-small": { plain: [right, failed] },
  });
  expect(result.main).toMatchObject({
    pairs: 1,
    mixed: 1,
    helped: 0,
    harmed: 0,
    estimates: { mean: [0, 0] },
  });
  expect(result.summaries[0]!.common.clear).toMatchObject({
    matrix: [0, 0, 1, 0, 0, 0, 1, 0, 0],
    lost: 2,
    gained: 2,
  });
  expect(result.summaries[1]!.all).toMatchObject({
    scheduled: 2,
    positive: 1,
    clean: 1,
    alarms: 0,
    wholeBounds: [1, 3],
    positiveFailures: { alignment: 1 },
    cleanFailures: { length: 1 },
  });
});

it("reconstructs the sealed incident design and every rendered annotation digest", () => {
  const { incidents, manifest } = readPanel();
  expect(manifest).toEqual(
    JSON.parse(readFileSync("scripts/edition2/panel/manifest.json", "utf8")),
  );
  const positives = incidents.map((i) => render(i, "positive", "plain"));
  const marks = positives.flatMap((r) => r.marks);
  for (const [role, count] of [
    ["person", 65],
    ["org", 44],
    ["address", 30],
    ["tech", 152],
  ] as const)
    expect(marks.filter((m) => m.role === role && !m.ambiguous)).toHaveLength(count);
  expect(marks.filter((m) => m.ambiguous)).toHaveLength(10);
  expect(incidents.flatMap((i) => render(i, "clean", "plain").marks)).toHaveLength(202);
  for (const [index, incident] of incidents.entries()) {
    if (incident.family !== 6) continue;
    const r = positives[index]!;
    const seen = r.marks
      .filter((m) => m.role !== "tech" && !m.ambiguous)
      .map((m) => m.group + "/" + r.input.slice(m.start, m.end));
    expect(new Set(seen).size).toBeLessThan(seen.length);
  }
  for (const author of ["a", "b", "c"]) {
    for (let family = 1; family <= 8; family++) {
      const group = incidents.filter((i) => i.family === family && i.id.startsWith(author));
      const mixed = group.some(
        (item) =>
          new Set(
            render(item, "positive", "plain")
              .marks.filter((m) => m.role !== "tech")
              .map((m) => m.role),
          ).size > 1,
      );
      expect(mixed).toBe(true);
    }
  }
});
