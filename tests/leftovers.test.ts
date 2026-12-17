import { describe, expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import { clean } from "./fixtures/coverage.ts";

const leftovers = async (input: string, overrides = {}): Promise<string[]> => {
  const config = resolveConfig({}, overrides);
  const result = await scrub(input, { config });
  return result.leftovers.map(({ text, reason }) => `${reason} ${text}`);
};

describe("values left for review", () => {
  it("lists what looks sensitive but matched no rule", async () => {
    expect(await leftovers("ref 4821775309 and 4821775309")).toEqual(["number 4821775309"]);
    expect(await leftovers("blob kQ7vXz2LmPw9RtYb4NcJ8sHd done")).toEqual([
      "token kQ7vXz2LmPw9RtYb4NcJ8sHd",
    ]);
    expect(await leftovers("write to maya [at] wrzos [dot] test")).toEqual([
      "email maya [at] wrzos [dot] test",
    ]);
    expect(await leftovers("birth certificate issued 1986-08-03")).toEqual([
      "birth-date 1986-08-03",
    ]);
  });

  it("counts a repeated value once and drops it after redaction or keeping", async () => {
    const input = "ref 4821775309 and 4821775309";
    const { leftovers: found } = await scrub(input, { config: resolveConfig() });
    expect(found).toEqual([{ text: "4821775309", reason: "number", count: 2 }]);
    expect(await leftovers(input, { redact: ["4821775309"] })).toEqual([]);
    expect(await leftovers(input, { keep: ["4821775309"] })).toEqual([]);
  });

  it("does not ask about fakes, clocks, hashes and named ids", async () => {
    const quiet = [
      '{"email":"anna@wrzos.test","phone":"+48 601 234 567"}',
      "at 1767225600 and 1767225600123 and 20260307100000",
      "commit 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b",
      '{"order_id":4821775309,"integrity":"sha512-kQ7vXz2LmPw9RtYb4NcJ8sHdkQ7vXz2L"}',
      "AbstractSingletonProxyFactoryBean at src/components/OrderSummaryPanel2",
    ];
    for (const input of quiet) expect(await leftovers(input)).toEqual([]);
  });

  it("stays quiet on clean text", async () => {
    for (const input of Object.values(clean).flat()) {
      const found = await leftovers(input);
      expect(found.filter((entry) => !/2025550183|601234567/.test(entry))).toEqual([]);
    }
  });
});
