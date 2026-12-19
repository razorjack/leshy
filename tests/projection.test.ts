import { expect, it } from "vite-plus/test";
import { projectNfc, projectionPlans } from "../scripts/studies/projection.ts";

const hit = (start: number, end: number, detector = "person") => ({
  start,
  end,
  score: 0.91,
  detector,
  type: detector,
});
it("maps normalized predictions back over all original marks and preceding graphemes", () => {
  const input = "🧪 Ze\u0301 | Lu\u0301ka\u0301s\u030c";
  const normalized = input.normalize("NFC");
  const projected = projectNfc(input, [hit(3, 5), hit(normalized.indexOf("L"), normalized.length)]);
  expect(projected.map((m) => input.slice(m.start, m.end))).toEqual([
    "Ze\u0301",
    "Lu\u0301ka\u0301s\u030c",
  ]);
  expect(() => projectNfc(input, [hit(0, input.length)])).toThrow();
  expect(() => projectNfc(input, [hit(5, 5)])).toThrow();
});
it("keeps the original score on duplicate positions and checks detector identity for containment", () => {
  const raw = hit(4, 8);
  const full = hit(1, 8);
  const cross = hit(0, 10, "org");
  const partial = hit(3, 6);
  const plans = projectionPlans([raw], [{ ...raw, score: 1 }, full, cross, partial]);
  expect(plans.union).toEqual([raw, full, cross, partial]);
  expect(plans.containing).toEqual([raw, full]);
});
