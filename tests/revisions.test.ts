import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const revision = "65eadfb4691e27b34a726f136a4471354348a161";
const value = async (input: string) => {
  const { replacements } = await scrub(input, { config });
  return replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd));
};

it("redacts both copies when a credential also appears as a revision", async () => {
  const input = "commit " + revision + "\napi_key=" + revision;
  expect(await value(input)).toEqual([revision, revision]);
  const token = "C3ust0m_serv1ce-t0ken";
  expect(await value("Authorization: Bearer " + token + "\nretry " + token)).toEqual([
    token,
    token,
  ]);
});

it("limits secret repeats to distinct, whole token values", async () => {
  expect(await value("password=42a7\nretry 42a7")).toEqual(["42a7"]);
  expect(await value("api_key=" + revision + "\nretry " + revision + "a")).toEqual([revision]);
  expect(await value("password=implementationdetails\nretry implementationdetails")).toEqual([
    "implementationdetails",
  ]);
});

it("recognizes a blame author after a 64-digit revision and an optional path", async () => {
  const long = revision + revision.slice(0, 24);
  for (const prefix of ["^" + long, long + " src/app.js"])
    expect(await value(prefix + " (Zoë Chan 2026-07-10 12:48:22 +0200 11) return true")).toEqual([
      "Zoë Chan",
    ]);
});
