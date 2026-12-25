import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { appears } from "./search.ts";

export const arms = ["original", "exact", "lower", "present"] as const;
type Arm = (typeof arms)[number] | "word";
export const lower = (s: string) => s.normalize("NFC").toLowerCase();
let active: Arm | undefined;
export const reserve = (fake: string, input: string, kept: string[]) => {
  assert(active);
  if (active === "original") return false;
  if (active === "exact") return kept.includes(fake);
  if (active === "word")
    return kept.some((value) => lower(value) === lower(fake) && appears(input, value));
  return kept.some(
    (value) => lower(value) === lower(fake) && (active !== "present" || input.includes(value)),
  );
};

export const run = async <T>(arm: Arm, task: () => Promise<T>) => {
  assert(!active);
  active = arm;
  try {
    return await task();
  } finally {
    active = undefined;
  }
};

export const install = () => {
  const target = new URL("../../../src/core/engine.ts", import.meta.url);
  const anchor = "originals.has(fake)";
  let installed = false;
  registerHooks({
    load(url, context, next) {
      if (url !== target.href) return next(url, context);
      const raw = readFileSync(target, "utf8");
      assert.equal(raw.split(anchor).length, 2);
      installed = true;
      return {
        shortCircuit: true,
        format: "module-typescript",
        source:
          "import {reserve} from " +
          JSON.stringify(import.meta.url) +
          ";\n" +
          raw.replace(anchor, anchor + " || reserve(fake, input, context.config.keep)"),
      };
    },
  });
  return () => assert(installed);
};
