import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import { unstyled } from "../src/core/detect/terminal.ts";
import type { Span } from "../src/core/types.ts";
import { crossingCases } from "../scripts/studies/crossing-cases.ts";
import { alternatives, crosses } from "../scripts/studies/crossing-policy.ts";
import { displaySeparators } from "../scripts/studies/crossing-display.ts";
import { slotMap } from "../scripts/studies/crossing-trace.ts";
import { digest } from "../scripts/climb/score.ts";

const person = (input: string, text: string): Span => {
  const start = input.indexOf(text);
  expect(start).toBeGreaterThanOrEqual(0);
  return {
    start,
    end: start + text.length,
    text,
    source: "semantic",
    type: "person",
    detector: "person",
    score: 0.91,
  };
};

it("keeps all nine reset placements visibly identical within each role", () => {
  const rows = crossingCases();
  expect(digest(rows)).toBe("7eab833b495cbd06071dcb49c00b016d51760003a1d0cd43e6b5b942cfe9f7e2");
  for (let i = 0; i < rows.length; i += 9) {
    const block = rows.slice(i, i + 9);
    expect(new Set(block.map((r) => unstyled(r.input))).size).toBe(1);
    expect(new Set(block.map((r) => r.input)).size).toBe(9);
    for (const row of block) expect(row.input.split("\x1b[0m")).toHaveLength(5);
  }
});

it("distinguishes a one-word crossing from a disjoint two-word shift", () => {
  for (const depth of [0, 1, 2]) {
    const input = "\x1b[0m".repeat(depth) + " review | Anna Tran";
    const target = person(input, "Anna Tran");
    const mapped = slotMap(input, (w) => w !== "\x1b")!(target)!;
    expect(mapped.shift).toBe(depth);
    expect(mapped.width).toBe(2);
    expect(crosses(mapped, target)).toBe(depth === 1);
    expect(mapped.end <= target.start).toBe(depth === 2);
  }
});

it("leaves competing predictions, declared names and unstyled records out of movement", () => {
  const input = "\x1b[0m review | Anna Tran";
  const hit = person(input, "| Anna"),
    target = person(input, "Anna Tran");
  const options = (old: Span[], aligned: Span[]) =>
    alternatives(input, old, [hit], aligned).get("move")![0];
  expect(options([hit], [target])).toBe(target);
  expect(options([hit], [target, { ...target }])).toBe(hit);
  expect(options([hit, person(input, "Tran")], [target])).toBe(hit);
  expect(options([hit], [{ ...target, score: 0.92 }])).toBe(hit);
  const linked = { ...hit, name: { of: "Anna Tran", part: "first" as const } };
  for (const spans of alternatives(input, [linked], [hit], [target]).values())
    expect(spans[0]).toBe(linked);
  const plain = unstyled(input);
  const old = person(plain, "| Anna");
  for (const spans of alternatives(plain, [old], [old], [person(plain, "Anna Tran")]).values())
    expect(spans[0]).toBe(old);
});

it("can restore both separators without changing either generated name or later offsets incorrectly", async () => {
  const input = "\x1b[36mreview | Marta Kowalska | ready\nassigned: Nils Tran\x1b[0m";
  const spans = [person(input, "| Marta"), person(input, ": Nils")];
  const config = resolveConfig();
  const old = await scrub(input, { config, semantic: async () => spans });
  const next = alternatives(input, spans, spans, []).get("display")!;
  const result = displaySeparators(input, old, next, []);
  expect(result.output).toBe(
    "\x1b[36mreview | " +
      old.replacements[0]!.fake +
      " Kowalska | ready\nassigned: " +
      old.replacements[1]!.fake +
      " Tran\x1b[0m",
  );
  for (const [i, r] of result.replacements.entries()) {
    expect(result.output.slice(r.start, r.end)).toBe(old.replacements[i]!.fake);
    expect(input.slice(r.sourceStart, r.sourceEnd)).toBe(["Marta", "Nils"][i]);
    expect(r.start).toBe(old.replacements[i]!.start + 2 * (i + 1));
  }
  expect(() =>
    displaySeparators(
      input,
      { ...old, replacements: old.replacements.map((r) => ({ ...r, fake: "Marta" })) },
      next,
      [],
    ),
  ).toThrow();
});
