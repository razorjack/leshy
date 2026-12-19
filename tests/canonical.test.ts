import { canonicalReport } from "../scripts/studies/canonical-score.ts";
import { expect, it } from "vite-plus/test";
import { canonicalCases } from "../scripts/studies/canonical.ts";

it("pairs different source offsets for canonically equivalent names and controls", () => {
  const texts = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = canonicalCases(split);
    expect(rows).toHaveLength(3456);
    for (let i = 0; i < rows.length; i += 2) {
      const composed = rows[i]!;
      const decomposed = rows[i + 1]!;
      const target = (row: typeof composed) => {
        texts.add(row.input);
        const mark = row.gold[0] ?? row.controls[0]!;
        if (!mark || mark.start < 0 || mark.end > row.input.length) throw new Error(row.id);
        return row.input.slice(mark.start, mark.end);
      };
      const a = target(composed);
      const b = target(decomposed);
      if (a === b || b.normalize("NFC") !== a || a.normalize("NFD") !== b)
        throw new Error(composed.id);
      if (composed.input !== decomposed.input.normalize("NFC")) throw new Error(decomposed.id);
    }
  }
  expect(texts.size).toBe(6912);
});

it("compares equivalent offsets while keeping gains separate from losses", () => {
  const [a, b, c, d] = canonicalCases("explore");
  const report = canonicalReport();
  const entry = (end: number) => [
    { start: 0, end, score: 0.91, type: "person", detector: "person" },
  ];
  report.record(a!, entry(a!.input.length), true);
  expect(() => report.summary()).toThrow("Incomplete");
  expect(() => report.record(d!, [], false)).toThrow("Unpaired");
  report.record(b!, entry(b!.input.length), false);
  report.record(c!, entry(c!.input.length), false);
  report.record(d!, entry(d!.input.length - 1), true);
  expect(report.summary().sensitive).toEqual({
    pairs: 2,
    failedNFC: 1,
    failedNFD: 1,
    onlyNFC: 1,
    onlyNFD: 1,
    differentPredictions: 1,
    differentOutcomeSamePredictions: 1,
  });
});
