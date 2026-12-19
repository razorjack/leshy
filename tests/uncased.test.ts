import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import { nameTokens } from "../src/core/generate/derive.ts";

const config = resolveConfig();

it("links either component of a declared name while leaving code and longer words alone", async () => {
  const input =
    'full_name="陳 子涵"\nThanks, 陳!\nPlease ask 子涵 about it.\nThanks, 陳.run()\nThanks, 陳明!';
  expect((await scrub(input, { config })).output).toBe(
    'full_name="joan corwin"\nThanks, joan!\nPlease ask corwin about it.\nThanks, 陳.run()\nThanks, 陳明!',
  );
});

it("retains vowel marks and distinguishes a different spelling", async () => {
  const input = 'full_name="مُحَمَّد حَسَن"\nThanks, مُحَمَّد!\nThanks, محمد!';
  expect((await scrub(input, { config })).output).toBe(
    'full_name="marcus roob"\nThanks, marcus!\nThanks, محمد!',
  );
});

it("uses the original offsets for a decomposed mention even before its declaration", async () => {
  const mention = "민수".normalize("NFD");
  const input = "Thanks, " + mention + '!\nfull_name="민수 박"';
  const out = await scrub(input, { config });
  const first = out.replacements[0]!;
  expect(input.slice(first.sourceStart, first.sourceEnd)).toBe(mention);
  expect(out.output).toBe('Thanks, charlie!\nfull_name="charlie boyer"');
  const keep = resolveConfig({}, { keep: [mention] });
  expect((await scrub(input, { config: keep })).output.startsWith("Thanks, " + mention + "!")).toBe(
    true,
  );
});

it("uses a separate pseudonym when a component could refer to either person", async () => {
  for (const names of [
    ["陳 子涵", "陳 小明"],
    ["陳 小明", "陳 子涵"],
  ]) {
    const input = names.map((name) => 'full_name="' + name + '"').join("\n") + "\nThanks, 陳!";
    expect((await scrub(input, { config })).output.split("\n").at(-1)).toBe("Thanks, nicole!");
  }
});

it("keeps both components of an uncased identity in the key", async () => {
  expect(nameTokens("王 子涵")).toEqual(["王", "子涵"]);
  expect(nameTokens("माया.सिंह")).toEqual(["माया", "सिंह"]);
  expect(nameTokens("A Gray")).toEqual(["gray"]);
  expect(nameTokens("A B")).toBeNull();
  const full = async (name: string) => (await scrub('full_name="' + name + '"', { config })).output;
  expect(await full("民 子涵")).not.toBe(await full("陳 子涵"));
  expect(await full("민수 박")).not.toBe(await full("민수 김"));
});

it("links a whole model prediction only in direct conversation", async () => {
  const name = "ประภา";
  const input = 'full_name="ประภา สมบูรณ์"\nThanks, ประภา!\nLabel: ประภา';
  const semantic = async () =>
    [input.indexOf(name, input.indexOf("Thanks")), input.lastIndexOf(name)].map((start) => ({
      start,
      end: start + name.length,
      text: name,
      detector: "person",
      type: "person" as const,
      score: 0.97,
      source: "semantic" as const,
    }));
  const result = await scrub(input, { config, semantic });
  expect(result.output).toBe('full_name="freda ebert"\nThanks, freda!\nLabel: wm');
});
