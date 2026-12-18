import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd));
};

it("uses the record type to distinguish a display name from a UI property", async () => {
  const input =
    "🔎 User(id=84, display='élise  d’ávila')\nCard(display='Main Window')\nEmployee { display: \"山田 太郎\" }";
  expect(await matches(input)).toEqual(["élise  d’ávila", "山田 太郎"]);
});

it("limits display hints to the typed object and respects disabled person detection", async () => {
  const value = "dara  xu";
  const input = "Person(display='" + value + "')";
  expect(
    await matches("AccountPerson(display='" + value + "')\nUser(display='inline-block')"),
  ).toEqual([]);
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((detector) => detector.type !== "person");
  expect((await scrub(input, { config: disabled })).output).toBe(input);
});
