import { expect, it } from "vite-plus/test";
import { SpanProcessor } from "../src/core/detect/semantic/gliner/processor.ts";
import { unstyled } from "../src/core/detect/terminal.ts";
import type { Span } from "../src/core/types.ts";
import { compactGrid } from "../scripts/studies/boundary-capture.ts";
import {
  cautiousAddition,
  cautiousPrune,
  combine,
  complete,
  contextualPrune,
  interfacePair,
  extendKnown,
  commandPrune,
  corroborate,
  repeatExtension,
  tailPrune,
  prune,
} from "../scripts/studies/boundary-policy.ts";
import {
  captions,
  challenge,
  pairedCaptions,
  palette,
} from "../scripts/studies/boundary-challenge.ts";

const person = (text: string, start = 0): Span => ({
  start,
  end: start + text.length,
  text,
  type: "person",
  detector: "person",
  source: "semantic",
  score: 0.94,
});
const vote = (s: Span, technical: boolean) => ({
  start: s.start,
  end: s.end,
  technical,
  score: 0.91,
});

it("rebuilds the span grid without changing token IDs or losing source offsets", () => {
  const processor = new SpanProcessor(
    { maxWidth: 2, clsTokenId: null },
    { encode: (w) => (w === "\x1b" ? [] : [123]), sepTokenId: 1 },
  );
  const raw = processor.prepareBatch(["\x1bAlex \x1bHunt"], ["person"]);
  const compact = compactGrid(raw, [1, 3], 2);
  expect(compact.inputsIds).toEqual(raw.inputsIds);
  expect(compact.wordsMasks).toEqual(raw.wordsMasks);
  expect(compact.batchWordsStartIdx).toEqual([[1, 7]]);
  expect(compact.batchWordsEndIdx).toEqual([[5, 11]]);
  expect(compact.spanIdxs).toEqual([
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 1],
    ],
  ]);
  expect(compact.textLengths).toEqual([2]);
  expect(() => compactGrid(raw, [1], 2)).toThrow();
});

it("adds an agreed visible name only across an unlinked, contained match", () => {
  const name = person("Marta\x1b[0m Vogel", 5);
  const input = "\x1b[33m" + name.text;
  const first = person("Marta", 5);
  const accepted = vote(name, false);
  expect(cautiousAddition(input, [first], [name], [accepted])).toEqual([name]);
  for (const match of [
    { ...first, source: "key-context" as const },
    { ...first, name: { of: "Marta Vogel", part: "first" as const } },
    { ...first, type: "org" as const },
  ]) {
    expect(cautiousAddition(input, [match], [name], [accepted])).toEqual([match]);
  }
  expect(cautiousAddition(input, [], [name], [vote(name, true)])).toEqual([]);
  expect(cautiousAddition(input, [], [name], [{ ...accepted, end: name.end - 1 }])).toEqual([]);
  expect(cautiousAddition(input, [], [name], [{ ...accepted, score: 0.79 }])).toEqual([]);
});

it("keeps crossing and adjacent source units covered in the union", () => {
  const input = "Left Name Suffix";
  const old = person("Left Name");
  const next = person("Name Suffix", 5);
  const combined = combine(input, [old], [next], "union", 0.9);
  expect(combined.map((s) => s.text)).toEqual(["Left Name", " Suffix"]);
  expect(combined.map((s) => [s.start, s.end])).toEqual([
    [0, 9],
    [9, input.length],
  ]);
});

it("protects conflicting, linked, repeated and non-semantic matches from a technical vote", () => {
  const s = { ...person("Rendering Options"), score: 0.52 };
  const v = vote(s, true);
  expect(cautiousPrune([s], [v])).toEqual([]);
  expect(cautiousPrune([s], [{ ...v, end: v.end + 1 }])).toEqual([s]);
  expect(cautiousPrune([s], [v, vote(s, false)])).toEqual([s]);
  const repeated = { ...s, start: 25, end: 25 + s.text.length };
  expect(cautiousPrune([s, repeated], [v])).toEqual([s, repeated]);
  for (const match of [
    { ...s, score: 0.88 },
    { ...s, source: "structural" as const },
    { ...s, name: { of: s.text, part: "first" as const } },
  ]) {
    expect(cautiousPrune([match], [v])).toEqual([match]);
    expect(prune([match], [v], 0.5, 0.05)).toEqual([match]);
  }
});

it("retains the same marked spelling and role across all four presentations", () => {
  const rows = challenge();
  expect(new Set(rows.map((r) => r.id)).size).toBe(24 * 8 * 2 * 4);
  for (let i = 0; i < rows.length; i += 8) {
    const positive = rows[i]!,
      negative = rows[i + 4]!;
    const mark = positive.gold[0]!;
    const value = positive.input.slice(mark.start, mark.end);
    expect(negative.input).toContain(value);
    for (const r of rows.slice(i, i + 4)) {
      expect(unstyled(r.input)).toBe(positive.input);
      expect(r.gold.map((m) => r.input.slice(m.start, m.end)).join(" ")).toBe(value);
    }
    for (const r of rows.slice(i + 4, i + 8)) {
      expect(unstyled(r.input)).toBe(negative.input);
      expect(r.gold).toHaveLength(0);
    }
  }
});

it("keeps the displaced mapping while adding uncovered words only", () => {
  const input = "\x1b[31mby Nora Smith\x1b[0m";
  const old = person("by Nora", 5);
  const corrected = person("Nora Smith", 8);
  expect(complete(input, [old], [corrected])).toEqual([old, person("Smith", 13)]);
  expect(complete(input, [], [corrected])).toEqual([]);
  expect(complete(input, [old], [{ ...corrected, type: "org" }])).toEqual([old]);
  const cut = person("by No", 5);
  expect(complete(input, [cut], [corrected])).toEqual([cut]);
  const linked = { ...old, name: { of: "Nora Smith", part: "first" as const } };
  expect(complete(input, [linked], [corrected])).toEqual([linked]);
});

it("requires a UI cue directly before the classification", () => {
  for (const key of [
    "caption",
    "payee",
    "customer.caption.owner",
    "buttonId",
    "customer button owner",
  ]) {
    const prefix = key + ' = "';
    const s = { ...person("Rendering Options", prefix.length), score: 0.51 };
    const input = prefix + s.text + '"';
    expect(contextualPrune(input, [s], [vote(s, true)])).toEqual(key === "caption" ? [] : [s]);
    expect(contextualPrune(input, [s], [vote(s, false)])).toEqual([s]);
  }
});

it("pairs technical and sensitive captions without changing the displayed value", () => {
  const rows = captions();
  expect(new Set(rows.map((r) => r.id)).size).toBe(576);
  for (let i = 0; i < rows.length; i += 6)
    for (let j = 0; j < 3; j++) {
      const row = rows[i + j]!,
        control = rows[i + j + 3]!;
      const mark = row.gold[0]!;
      expect(mark.start).toBeGreaterThanOrEqual(0);
      expect(control.input).toContain(row.input.slice(mark.start, mark.end));
      expect(control.gold).toHaveLength(0);
    }
});

it("requires a distinct cue on the same line and respects an identity vote", () => {
  for (const join of [" in panel ", "\npanel ", " alongside "]) {
    const input = "button Rendering Options" + join + "Review Settings";
    const s = { ...person("Rendering Options", 7), score: 0.51 };
    const second = person("Review Settings", input.indexOf("Review"));
    const votes = [vote(s, true), vote(second, true)];
    expect(interfacePair(input, [s], votes)).toEqual(join === " in panel " ? [] : [s]);
    expect(interfacePair(input, [s], [...votes, vote(second, false)])).toEqual([s]);
  }
});

it("changes provenance without changing the displayed line in paired captions", () => {
  const rows = pairedCaptions();
  expect(new Set(rows.map((r) => r.id)).size).toBe(576);
  for (let i = 0; i < rows.length; i += 6)
    for (let j = 0; j < 3; j++) {
      const control = rows[i + j]!,
        row = rows[i + j + 3]!;
      expect(row.input.split("\n")[1]).toBe(control.input.split("\n")[1]);
      expect(row.gold[0]!.start).toBeGreaterThan(row.input.indexOf("\n"));
      expect(control.gold).toHaveLength(0);
    }
});

it("leaves disputed completions from overlapping model windows untouched", () => {
  const input = "\x1b[34mAnne Marie Green";
  const old = person("Anne", 5);
  const a = person("Anne Marie", 5),
    b = person("Anne Marie Green", 5);
  expect(complete(input, [old], [a, b])).toEqual([old]);
  expect(complete(input, [old], [b, a])).toEqual([old]);
});

it("expands an unambiguous recognized name as one replacement", () => {
  const text = "\x1b[34mMaria Smith";
  const first = person("Maria", 5),
    full = person("Maria Smith", 5);
  expect(extendKnown(text, [first], [full])).toEqual([full]);
  expect(extendKnown(text, [first], [{ ...full, score: 0.6 }])).toEqual([first]);
  expect(extendKnown(text, [first], [full, person("Smith", 11)])).toEqual([first]);
});

it("checks the existing interface grammar in addition to the competing prompt", () => {
  expect(palette()).toHaveLength(648);
  for (const label of ["Open File", "Rendering Options"]) {
    const s = { ...person(label, 7), score: 0.5 };
    expect(commandPrune("button " + label, [s], [vote(s, true)])).toEqual(
      label === "Open File" ? [] : [s],
    );
  }
});

it("extends only an existing fragment of a repeated separately styled name", () => {
  const text = "\x1b[34mMaria Smith\x1b[0m";
  const input = text + " " + text;
  const first = person("Maria", 5),
    full = person("Maria Smith", 5);
  const both = [full, person("Maria Smith", text.length + 6)];
  expect(repeatExtension(input, [first], both)).toEqual([full]);
  expect(repeatExtension(input, [first], [full])).toEqual([first]);
  expect(repeatExtension(input, [], both)).toEqual([]);
});

it("checks exact ownership before suppressing an address beyond the grid", () => {
  const input = "\x1b[36mINFO\x1b[0m done.";
  const s = {
    ...person("done.", input.indexOf("done.")),
    type: "address" as const,
    detector: "address",
  };
  expect(tailPrune(input, [s], [s], true)).toEqual([]);
  expect(tailPrune(input, [s], [], true)).toEqual([s]);
  expect(tailPrune(input + " extra words", [s], [s], true)).toEqual([s]);
  expect(tailPrune(input + " extra".repeat(300), [s], [s], false)).toEqual([s]);
});

it("vetoes removal on even a weak overlapping prediction of an identity", () => {
  const s = person("running.", 5),
    v = vote(s, true);
  expect(corroborate([s], [], [], [v])).toEqual([]);
  expect(corroborate([s], [], [], [])).toEqual([s]);
  expect(corroborate([s], [], [{ ...s, score: 0.25 }], [v])).toEqual([s]);
  expect(corroborate([s], [], [], [v, vote(s, false)])).toEqual([s]);
});
