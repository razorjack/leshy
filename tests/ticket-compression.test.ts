import { expect, it } from "vite-plus/test";
import { tickets } from "../scripts/studies/ticket-scope.ts";
import { compressionStudy } from "../scripts/studies/ticket-compression.ts";

const pair = tickets()
  .filter((row) => row.gap === "long")
  .slice(0, 2);
it("separates sensitivity to a remote name from sensitivity to preprocessing", async () => {
  const entry = (i: number) => ({
    ...pair[i]!.target,
    type: "person" as const,
    detector: "person",
    score: 0.99,
  });
  const { groups } = await compressionStudy(pair, async (_, i) => ({
    full: [entry(i)],
    compact: i === 0 ? [entry(i)] : [],
    length: 700 + i,
  }));
  const group = groups["before/unequal/reference"]!;
  expect(group).toMatchObject({
    pairs: 1,
    fullRaw: 0,
    compactRaw: 1,
    bothRaw: 0,
    raw: { pairs: 2, lossRows: 1, gainRows: 0, lost: pair[1]!.alias.length },
  });
  expect(groups.all).toEqual(group);
  expect(groups["before/equal"]).toBeUndefined();
});
it("requires a complete paired comparison with full token counts", async () => {
  const missing = async () => ({ full: [], compact: [], length: 0 });
  await expect(compressionStudy(pair, missing)).rejects.toThrow("token count");
  await expect(compressionStudy(pair.slice(0, 1), missing)).rejects.toThrow("paired long tickets");
});
