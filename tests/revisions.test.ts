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

it("trims model guesses on Git syntax while preserving identity detections", async () => {
  const branch = "Marta Stone";
  const input = "commit " + revision + " (HEAD -> " + branch + ")\nparent " + revision;
  const semantic = async () =>
    [revision, "HEAD", branch, "parent"].map((text) => ({
      detector: "person",
      type: "person",
      score: 0.99,
      source: "semantic" as const,
      text,
      start: input.indexOf(text),
      end: input.indexOf(text) + text.length,
    }));
  const out = await scrub(input, { config, semantic });
  expect(
    out.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd)),
  ).toEqual([branch]);
});

it("keeps the repeated credential even when the model also tags the revision", async () => {
  const input = "commit " + revision + "\napi_key=" + revision;
  const semantic = async () => [
    {
      detector: "person",
      type: "person",
      score: 0.99,
      source: "semantic" as const,
      text: revision,
      start: 7,
      end: 7 + revision.length,
    },
  ];
  expect((await scrub(input, { config, semantic })).replacements.map((hit) => hit.type)).toEqual([
    "api-key",
    "api-key",
  ]);
});

it("distinguishes an index file mode from a nearby phone and a validated tax ID", async () => {
  const index = "index 59aecf2abc..be914acf320 100644";
  expect(await value(index + "\ncall 320 100644")).toEqual(["320 100644"]);
  expect(await value("note 59aecf2abc..be914acf320 100644")).toEqual(["320 100644"]);
  const collision = "7d9b126068500b20431f1c879e25b84709425460";
  expect(await value("commit " + collision)).toEqual(["84709425460"]);
});

it("recognizes conventional patch filenames without ignoring personal paths", async () => {
  const input = "diff --git a/main.py b/main.py\n--- a/main.py\n+++ b/main.py\n+++ b/Zoë Chan.py";
  const semantic = async () =>
    Array.from(input.matchAll(/main\.py|Zoë Chan/g), (match) => ({
      detector: "person",
      type: "person",
      score: 0.99,
      source: "semantic" as const,
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    }));
  const out = await scrub(input, { config, semantic });
  expect(
    out.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd)),
  ).toEqual(["Zoë Chan"]);
});

it("protects repeats even when object IDs lack digits or letters", async () => {
  for (const token of ["deadbeef".repeat(8), "af".repeat(20), "1234".repeat(10)]) {
    const input = "commit " + token + "\napi_key=" + token;
    expect(await value(input)).toEqual([token, token]);
  }
  expect(await value("index cafeabc..a1b234c 100755\npassword=cafeabc")).toEqual([
    "cafeabc",
    "cafeabc",
  ]);
});
