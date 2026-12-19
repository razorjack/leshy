import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map(({ sourceStart, sourceEnd }) =>
    input.slice(sourceStart, sourceEnd),
  );
};

it("protects the complete service name when a company field supplies the identity", async () => {
  const company = 'company="System Service LLC"';
  for (const name of ["System Service", "system service", "SYSTEM  SERVICE"]) {
    const actor = 'actor="' + name + '"';
    expect(await matches(actor)).toEqual([]);
    expect(await matches(actor + "\n" + company)).toEqual([name, "System Service LLC"]);
    expect(await matches(company + "\n" + actor)).toEqual(["System Service LLC", name]);
  }
});

it("requires both words together and retains the everyday-word guard on prose", async () => {
  expect(await matches('company="System Client LLC"\nAssigned to SYSTEM CLIENT.')).toEqual([
    "System Client LLC",
    "SYSTEM CLIENT",
  ]);
  for (const text of [
    "system, client",
    "system clients",
    "system\nclient",
    "client system",
    "system server",
  ]) {
    expect(await matches('company="System Client LLC"\n' + text)).toEqual(["System Client LLC"]);
  }
  expect(await matches('company="Will May LLC"\nwill may')).toEqual(["Will May LLC"]);
});

it("recognizes mixed-case legal suffixes before splitting program identifiers", async () => {
  for (const suffix of ["GmbH", "GMBH", "gmbh", "GbR", "GmbH & Co. KG"]) {
    const official = "System Service " + suffix;
    const input = 'From: system service\ncompany="' + official + '"';
    expect(await matches(input)).toEqual(["system service", official]);
  }
});

it("keeps every word in the trading name before the legal form", async () => {
  const input = 'company="Control Group GmbH"\nReceived by CONTROL GROUP';
  expect(await matches(input)).toEqual(["Control Group GmbH", "CONTROL GROUP"]);
});

it("indexes a short multiword trading name even when no individual word is distinctive", async () => {
  const input = '<button aria-label="User  Group"></button>\ncompany="User Group Ltd"';
  expect(await matches(input)).toEqual(["User  Group", "User Group Ltd"]);
  expect(await matches('company="User Group Ltd"\nuser logged in')).toEqual(["User Group Ltd"]);
});

it("matches a declared business across decomposed capitals without splitting its accents", async () => {
  const heading = "ÉCOLE PRIVÉE".normalize("NFD");
  const field = 'company="école privée GmbH"';
  const line = "[07:42:33.917] " + heading + ": stopped";
  expect(await matches(line + "\n" + field)).toEqual([heading, "école privée GmbH"]);
  expect(await matches(field + "\r\n" + line)).toEqual(["école privée GmbH", heading]);
  expect(await matches(line)).toEqual([]);
  expect(await matches('company="école privée GmbH"\nÉCOLE PUBLIQUE')).toEqual([
    "école privée GmbH",
  ]);
});
