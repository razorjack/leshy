import { expect, it } from "vite-plus/test";
import { randomSalt } from "../src/lib/salt.ts";
import { DEFAULT_SALT, resolveConfig } from "../src/core/config.ts";
import { makeContext } from "../src/core/generate/context.ts";
import { scrub } from "../src/core/engine.ts";

it("draws 128 bits for each install", () => {
  const salts = new Set(Array.from({ length: 50 }, randomSalt));
  expect(salts.size).toBe(50);
  for (const salt of salts) expect(salt).toMatch(/^[\da-f]{32}$/);
});

it("stops a guess made with the public salt from confirming a private one", async () => {
  const input = '{"dob":"1986-08-03","phone":"+48 601 234 567","full_name":"Jan Kowalski"}';
  const known = await scrub(input, { config: resolveConfig({ salt: DEFAULT_SALT }) });
  const hidden = await scrub(input, { config: resolveConfig({}, { salt: randomSalt() }) });
  const publicFakes = known.replacements.map((replacement) => replacement.fake);
  for (const replacement of hidden.replacements)
    expect(publicFakes).not.toContain(replacement.fake);
});

it("links identities by name tokens whatever the type", async () => {
  const seedOf = async (original: string, type: string): Promise<number> =>
    (await makeContext({ original, type, salt: "s" })).personSeed;
  const person = await seedOf("Jan Kowalski", "person");
  expect(await seedOf("jan.kowalski@corp.com", "email")).toBe(person);
  expect(await seedOf("jan_kowalski", "username")).toBe(person);
  expect(await seedOf("Anna Kowalski", "person")).not.toBe(person);
});
