import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

let pending: { occupy?: string; skip?: string } | undefined;
export const before = (owners: Map<string, string>) => {
  assert(pending);
  if (pending.occupy) owners.set(pending.occupy, "[synthetic prior owner]");
};
export const assign = (owners: Map<string, string>, fake: string, owner: string) => {
  assert(pending);
  if (fake !== pending.skip) owners.set(fake, owner);
};
export const intervene = async <T>(
  settings: NonNullable<typeof pending>,
  run: () => Promise<T>,
) => {
  assert(!pending);
  pending = settings;
  try {
    return await run();
  } finally {
    pending = undefined;
  }
};

export const install = () => {
  const target = new URL("../../../src/core/engine.ts", import.meta.url);
  const init = "const fakeOwners = new Map<string, string>();";
  const set = "fakeOwners.set(fake, generateContext.normalized);";
  let installed = false;
  registerHooks({
    load(url, context, next) {
      if (url !== target.href) return next(url, context);
      const raw = readFileSync(target, "utf8");
      for (const token of [init, set]) assert.equal(raw.split(token).length, 2);
      installed = true;
      return {
        shortCircuit: true,
        format: "module-typescript",
        source:
          "import {before,assign} from " +
          JSON.stringify(import.meta.url) +
          ";\n" +
          raw
            .replace(init, init + " before(fakeOwners);")
            .replace(set, "assign(fakeOwners,fake,generateContext.normalized);"),
      };
    },
  });
  return () => assert(installed);
};
