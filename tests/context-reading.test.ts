import { expect, it } from "vite-plus/test";
import {
  organizationReading,
  supportedReading,
  supportedSpans,
} from "../scripts/studies/context-reading.ts";
import { tokenVote } from "../scripts/studies/context-votes.ts";
import { pairedContext } from "../scripts/studies/context-report.ts";
import { desktopOutcome } from "../scripts/studies/desktop-choice.ts";
import type { Span } from "../src/core/types.ts";

const span: Span = {
  type: "org",
  detector: "org",
  start: 0,
  end: 10,
  text: "Maple Vale",
  score: 0.9,
  source: "semantic",
};
const rule = { mass: 0.01, minimum: 0.8, overlap: false, type: "both" } as const;
it("keeps losing class mass separate from the most likely token class", () => {
  const [index, probability, person, org] = tokenVote(
    ["O", "B-SURNAME", "I-SURNAME", "B-COMPANY_NAME"],
    Float32Array.of(2, 1, 1, 0),
  );
  expect(index).toBe(0);
  expect(person).toBeCloseTo(org * 2 * Math.E);
  expect(probability + person + org).toBeCloseTo(1);
  expect(() => tokenVote(["O"], Float32Array.of(NaN))).toThrow();
});

it("requires support of the same type at the projected source location", () => {
  const input = "\x1b[0mMaple Vale";
  const candidates = supportedSpans(
    input,
    [],
    [span],
    [
      [0, 3, 1, 0.9, 0, 0.9],
      [4, 9, 0, 0.8, 0.16, 0.04],
    ],
  );
  expect(supportedReading([], candidates, rule)).toEqual([{ ...span, start: 4, end: 14 }]);
  expect(supportedReading([], candidates, { ...rule, mass: 0.05 })).toEqual([]);
  expect(supportedSpans("Maple\x1b[0m Vale", [], [span], [])).toEqual([]);
  expect(supportedSpans("Maple Vale_id", [], [span], [])).toEqual([]);
});

it("keeps touching candidates separate from overlapping predictions", () => {
  const raw = [{ ...span, end: 5, text: "Maple" }];
  const candidates = supportedSpans(span.text, raw, [span], [[0, 5, 0, 0.7, 0, 0.3]]);
  expect(supportedReading(raw, candidates, rule)).toEqual(raw);
  expect(supportedReading(raw, candidates, { ...rule, overlap: true })).toEqual([...raw, span]);
  expect(supportedSpans(span.text, [span], [span], [])).toEqual([]);
});

it("compares marked positions relative to a moved value and reports invalid pairs", () => {
  const rows = ["Anne", "log\nAnne"].map((input, i) => ({
    input,
    id: "person/1/1/0/" + i,
    format: "plain",
    gold: [{ start: input.length - 4, end: input.length, type: "person" }],
  }));
  const record = desktopOutcome(rows[0]!, { output: "Anne", replacements: [], leftovers: [] });
  const pass = {
    model: "probe",
    corpus: "test",
    outputs: "test",
    suite: "example",
    records: [
      { ...record, ranges: [[0, 2] as const] },
      { ...record, ranges: [[5, 7] as const] },
    ],
  };
  expect(pairedContext(rows, pass, pass, [[0, 1]])).toMatchObject({
    lost: 1,
    gained: 1,
    valid: 1,
    damaged: "",
  });
  pass.records[0]!.violations = 1;
  expect(pairedContext(rows, pass, pass, [[0, 1]])).toMatchObject({
    invalidBefore: 1,
    valid: 0,
    lost: 0,
  });
});

it("adds complete disjoint companies in prose while keeping the existing predictions", () => {
  const input = "Maple Vale called today\nopen";
  const local = { ...span, score: 0.95 };
  expect(organizationReading(input, [], [local])).toEqual([local]);
  expect(organizationReading(input, [], [span])).toEqual([]);
  expect(organizationReading(input, [span], [local])).toEqual([span]);
  expect(organizationReading("Maple Vale\rrequest response", [], [local])).toEqual([]);
  expect(organizationReading(input, [], [{ ...local, type: "person" }])).toEqual([]);
});
