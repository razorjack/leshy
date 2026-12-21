/// <reference types="node" />
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { detect, scrub } from "../../src/core/engine.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { accentExamples } from "./accents.ts";
import { csv } from "./context-report.ts";
import { repeatedName } from "./style-identity.ts";

const source = process.argv[2];
if (!source) throw Error("Supply baseline source directory");
const original: typeof import("../../src/core/engine.ts") = await import(
  pathToFileURL(resolve(source, "src/core/engine.ts")).href
);

const branch = async (salt: string, early: boolean) => {
  const name = "Nina Branch";
  const input = "Switched to a new Branch\nrequested by \x1b[35m" + name + "\x1b[0m";
  const start = input.indexOf(name) - Number(early),
    end = input.indexOf(name) + name.length;
  const seed: Span = {
    type: "person",
    detector: "person",
    source: "semantic",
    start,
    end,
    score: 0.99,
    text: input.slice(start, end),
  };
  const context = { config: resolveConfig({ salt, locale: "en" }), semantic: async () => [seed] };
  const result = await scrub(input, context);
  if (JSON.stringify(result) !== JSON.stringify(await original.scrub(input, context)))
    throw Error("Changed isolated surname");
  const spans = await detect(input, context);
  if (spans.length !== 2 || spans[0]!.text !== "Branch" || spans[1]!.text !== name)
    throw Error("Unexpected ranges");
  const [label, person] = result.replacements;
  return Number(unstyled(person!.fake).split(" ").at(-1) === unstyled(label!.fake));
};
const rows = [];
for (const salt of ["leshy-v1", "second-study-salt"]) {
  console.error(
    salt,
    "same surname with clipped prediction",
    await branch(salt, true),
    "with exact prediction",
    await branch(salt, false),
  );
  for (const phase of ["development", "transfer"] as const) {
    for (const middle of [false, true]) {
      for (const form of ["plain", "exact", "preceding"] as const) {
        const counts = {
          documents: 0,
          covered: 0,
          oldWrongOwner: 0,
          newWrongOwner: 0,
          oldDifferent: 0,
          newDifferent: 0,
          nowDiffer: 0,
          oldOuter: 0,
          newOuter: 0,
          newMiddleOnly: 0,
          retries: 0,
        };
        for (const [text] of accentExamples[phase]) {
          const name = middle ? text.replace(" ", " Jana ") : text;
          const a = await repeatedName(name, form, salt, original);
          const b = await repeatedName(name, form, salt);
          if (a.covered !== b.covered || a.linked !== b.linked)
            throw Error("Changed coverage or linkage");
          if (form !== "preceding" && JSON.stringify(a) !== JSON.stringify(b))
            throw Error("Changed control");
          counts.documents++;
          counts.covered += b.covered;
          counts.oldWrongOwner += a.wrongOwner;
          counts.newWrongOwner += b.wrongOwner;
          counts.oldDifferent += a.different;
          counts.newDifferent += b.different;
          counts.nowDiffer += Number(!a.different && b.different);
          counts.oldOuter += a.differentOuter;
          counts.newOuter += b.differentOuter;
          counts.newMiddleOnly += b.differentMiddleOnly;
          counts.retries += b.apostropheRetry;
        }
        rows.push({ phase, salt, words: middle ? 3 : 2, form, ...counts });
      }
    }
  }
}
csv(rows);
