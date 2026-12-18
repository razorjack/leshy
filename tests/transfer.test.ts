import { expect, it } from "vite-plus/test";
import { eventCounts, transferCases } from "../scripts/studies/transfer.ts";
import { development, validation } from "../scripts/race/corpus.ts";
import { contextProbes } from "../scripts/studies/contexts.ts";
import { neighborProbes } from "../scripts/studies/neighbors.ts";
import { encodingProbes } from "../scripts/studies/encodings.ts";

it("keeps the transfer set distinct from development and validation documents", () => {
  const rows = transferCases();
  const known = new Set(
    [development, validation, contextProbes, neighborProbes, encodingProbes].flatMap((make) =>
      make().map((row) => row.input),
    ),
  );
  expect(rows).toHaveLength(9216);
  expect(new Set(rows.map((row) => row.input)).size).toBe(rows.length);
  expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  expect(rows.some((row) => known.has(row.input))).toBe(false);
});

it("rotates the two labeled slots independently and keeps the surrounding text fixed", () => {
  const cases = transferCases();
  for (let offset = 0; offset < cases.length; offset += 4) {
    const group = cases.slice(offset, offset + 4);
    const masked = group.map(({ input, gold, controls }) => {
      if (input.startsWith("{")) {
        const event = JSON.parse(input).event;
        if (event) JSON.parse(event);
      }
      const spans = [...gold, ...controls].sort((a, b) => b.start - a.start);
      return spans.reduce(
        (text, { start, end }) => text.slice(0, start) + "$" + text.slice(end),
        input,
      );
    });
    expect(new Set(masked).size).toBe(1);
    expect(group.map((row) => row.controls.length)).toEqual([0, 1, 1, 2]);
    const values = group.map(({ input, gold }) =>
      Object.fromEntries(gold.map(({ type, start, end }) => [type, input.slice(start, end)])),
    );
    const both = values[0]!;
    expect(values).toEqual([both, { person: both.person }, { org: both.org }, {}]);
  }
});

it("excludes unscorable pairs before measuring changes in both directions", () => {
  expect(eventCounts(["a", "b", "c", "d"], ["b", "e", "f"], new Set(["c", "e"]))).toEqual({
    before: 3,
    after: 2,
    added: 1,
    removed: 2,
  });
});
