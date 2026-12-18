import { expect, it } from "vite-plus/test";
import { spellingPairs } from "../scripts/studies/spellings.ts";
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
