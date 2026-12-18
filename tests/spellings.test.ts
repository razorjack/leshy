import { expect, it } from "vite-plus/test";
import { auditControls, spellingPairs } from "../scripts/studies/spellings.ts";
import { isGivenName } from "../src/core/generate/givenNames.ts";

it("holds offsets and context fixed while moving one given name outside the lookup", () => {
  let count = 0;
  for (const [a, b] of spellingPairs()) {
    const { start, end } = a.gold[0]!;
    const known = a.input.slice(start, end).split(" ")[0]!;
    const altered = b.input.slice(start, end).split(" ")[0]!;
    if (
      !isGivenName(known) ||
      isGivenName(altered) ||
      known.length !== altered.length ||
      a.input.replace(known, altered) !== b.input ||
      known.split("").filter((letter, i) => letter !== altered[i]).length !== 1
    )
      throw new Error("Unmatched spelling pair " + a.id);
    count++;
  }
  expect(count).toBe(9216);
});

it("measures quoted and unquoted actors with the same spelling perturbations", () => {
  const samples = [...spellingPairs("audit")];
  expect(samples).toHaveLength(3456);
  for (const [left, right] of samples) {
    const slot = left.gold[0]!;
    if (
      left.input.slice(0, slot.start) !== right.input.slice(0, slot.start) ||
      left.input.slice(slot.end) !== right.input.slice(slot.end) ||
      left.input === right.input
    )
      throw new Error("Unmatched audit pair");
  }
  expect(new Set(auditControls().map((row) => row.input)).size).toBe(576);
});
