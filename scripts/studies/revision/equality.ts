import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import type { Span } from "../../../src/core/types.ts";
type Policy = "auto" | "on" | "off";
let policy: Policy = "auto";
export const enforce = (value: Policy) => {
  policy = value;
};
export const filtered = (spans: Span[], keep: string[], styled: boolean) => {
  if (policy === "off" || (policy === "auto" && !styled)) return spans;
  const kept = new Set(keep);
  return spans.filter((s) => !kept.has(s.text));
};
export const installEquality = () => {
  const file = new URL("../../../src/core/detect/terminal.ts", import.meta.url).href;
  let loaded = false;
  registerHooks({
    load(url, ctx, next) {
      if (url !== file) return next(url, ctx);
      const source = readFileSync(new URL(url), "utf8");
      const plain = "return filterControlLabels(input, original.spans, original.captions);";
      const styled =
        "return filterControlLabels(text, merged, rules.captions)\n    .map(restore)\n    .filter((span) => !kept.has(span.text));";
      assert.equal(source.split(plain).length, 2);
      assert.equal(source.split(styled).length, 2);
      loaded = true;
      const adjusted = source
        .replace(
          plain,
          "return filtered(filterControlLabels(input, original.spans, original.captions),keep,false);",
        )
        .replace(
          styled,
          "return filtered(filterControlLabels(text, merged, rules.captions).map(restore),keep,true);",
        );
      return {
        shortCircuit: true,
        format: "module-typescript",
        source: "import {filtered} from " + JSON.stringify(import.meta.url) + ";\n" + adjusted,
      };
    },
  });
  return () => assert(loaded);
};
