import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import type { Span } from "../../../src/core/types.ts";
let active: Span[] | undefined;
export const override = () => {
  assert(active);
  return active;
};
export const install = () => {
  const target = new URL("../../../src/core/engine.ts", import.meta.url);
  const anchor = "const spans = await detect(input, context);";
  registerHooks({
    load(url, context, next) {
      if (url !== target.href) return next(url, context);
      const raw = readFileSync(target, "utf8");
      assert.equal(raw.split(anchor).length, 2);
      return {
        shortCircuit: true,
        format: "module-typescript",
        source:
          "import {override} from " +
          JSON.stringify(import.meta.url) +
          ";\n" +
          raw.replace(anchor, "const spans = override();"),
      };
    },
  });
};

export const inject = async <T>(spans: Span[], run: () => Promise<T>) => {
  assert(!active);
  active = spans;
  try {
    return await run();
  } finally {
    active = undefined;
  }
};
