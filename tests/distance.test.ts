import { expect, it } from "vite-plus/test";
import { condense } from "../src/core/detect/semantic/repeatedLines.ts";
import { distanceReport } from "../scripts/studies/distance-score.ts";
import { distanceCases } from "../scripts/studies/distance.ts";

it("varies the final surname independently of the first message and retains the padding", () => {
  const rows = distanceCases();
  const unique = new Set<string>();
  const ids = new Set<string>();
  for (let i = 0; i < rows.length; i += 2) {
    const first = rows[i]!;
    const second = rows[i + 1]!;
    for (const row of [first, second]) {
      unique.add(row.input);
      ids.add(row.id);
      if (row.gold.length + row.controls.length !== 2) throw new Error(row.id);
      const compact = condense(row.input);
      if (compact.text !== row.input) throw new Error("Repeated padding: " + row.id);
      if (row.input.split("DEBUG flush ").length - 1 !== Number(row.id.split("/")[2]))
        throw new Error(row.id);
    }
    const last = first.gold.at(-1)!;
    const target = second.controls[0] ?? second.gold[0]!;
    const prior = second.input.slice(target.start, target.end);
    const surname = second.input.slice(last.start, second.gold.at(-1)!.end).split(" ")[1]!;
    const shared = prior.split(" ").includes(surname);
    const unrelated = first.id.endsWith("/3/0");
    if (shared === unrelated) throw new Error(first.id);
    if (first.input.slice(0, last.start) !== second.input.slice(0, last.start))
      throw new Error(first.id);
    if (!first.input.slice(last.start, last.end).endsWith(" Moreno")) throw new Error(first.id);
  }
  expect(unique.size).toBe(4608);
  expect(ids.size).toBe(unique.size);
});

it("measures changes to the first message separately from later model predictions", () => {
  const [first, second] = distanceCases();
  const measurement = distanceReport();
  measurement.record(first!, [], []);
  expect(() => measurement.summary()).toThrow();
  const { start, end } = second!.gold[0]!;
  const label = second!.controls[0]!;
  measurement.record(
    second!,
    [{ start, end, score: 1, detector: "person", type: "person" }],
    [{ sourceStart: label.end - 4, sourceEnd: label.end }],
  );
  expect(measurement.summary()["0/0"]).toMatchObject({
    pairs: 1,
    changedPredictions: 0,
    newTouchSamePredictions: 1,
    gainedFull: 0,
  });
});
