import { expect, it } from "vite-plus/test";
import { reportedSpeech } from "../scripts/studies/reported-speech.ts";

it("rotates the declaration alone and preserves the same word in the other excerpt", () => {
  const unique = new Set<string>();
  for (const role of ["personal", "technical", "ambiguous"] as const) {
    const rows = reportedSpeech(role);
    expect(rows.length).toBe(24 * (role === "ambiguous" ? 6 : 12) * 4);
    for (const [index, row] of rows.entries()) {
      unique.add(row.input);
      const name = /full_name="([^"]+)"/.exec(row.input)![1]!;
      const sibling = rows[index ^ 1]!;
      const strip = (input: string) => input.replace(/full_name="[^"]+"/, "");
      const mention = [...row.gold, ...(row.controls ?? [])].find(
        ({ start, end }) => row.input.slice(start, end) !== name,
      )!;
      if (
        !mention ||
        name.endsWith(" " + row.input.slice(mention.start, mention.end)) !==
          row.id.endsWith("/same") ||
        strip(row.input) !== strip(sibling.input) ||
        row.gold.length !== (role === "personal" ? 2 : 1)
      )
        throw Error(row.id);
    }
  }
  expect(unique.size).toBe(2880);
});
