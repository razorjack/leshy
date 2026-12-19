import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const originalValues = async (input: string, config = resolveConfig()) => {
  const result = await scrub(input, { config });
  return result.replacements.map(({ sourceStart, sourceEnd }) =>
    input.slice(sourceStart, sourceEnd),
  );
};

it("uses the active country alias for a label with spaces and preserves neighboring fields", async () => {
  for (const [label, name] of [
    ["Nombre completo", "alice smith"],
    ["Nom complet", "Marc Dubois"],
    ["Ansprechpartner", "Emma  von Brink"],
    ["Namn", "Alice  Drake"],
  ] as const) {
    const input = "🔎 " + label + ": " + name + " | state=ready";
    expect(await originalValues(input), input).toEqual([name]);
    expect(await originalValues(input, resolveConfig({ countries: [] }))).toEqual([]);
    expect(await originalValues(input, resolveConfig({ disable: ["person"] }))).toEqual([]);
  }
});

it("uses the same seed across spellings of a recognized label", async () => {
  for (const salt of ["", "other"]) {
    const config = resolveConfig({}, { salt });
    const canonical = await scrub('full_name="alice smith"', { config });
    const expected = canonical.replacements[0]!.fake;
    for (const input of [
      "Nombre completo: alice smith",
      "nombre_completo=alice smith",
      '{"nombreCompleto":"alice smith"}',
    ]) {
      expect((await scrub(input, { config })).output).toBe(input.replace("alice smith", expected));
    }
  }
});

it("keeps action words after a first name and avoids declaring a person from a surname alone", async () => {
  for (const status of ["disconnected", "left", "rose", "requested access"]) {
    expect(await originalValues("Namn: Alice " + status)).toEqual(["Alice"]);
  }
  for (const text of ["on hold", "Create Post", "Invalid Format", "Alice disconnected"]) {
    expect(await originalValues("Nombre completo: " + text)).toEqual([]);
  }
});

it("does not consume the next metadata label when a person field is empty", async () => {
  expect(await originalValues("Namn:\nstate: ready")).toEqual([]);
  expect(await originalValues("Full name:\r\n  count: 13\nname: Anna")).toEqual(["Anna"]);
  expect(await originalValues("name:\njack: true")).toContain("jack:");
  expect(await originalValues("name:\nBranch: main")).toContain("Branch:");
  expect(await originalValues("password:\nstate: ready")).toContain("state:");
});
