import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inject, install } from "./type-hook.ts";
import type { Span } from "../../../src/core/types.ts";
import { json } from "../revision/tables.ts";

interface Example {
  id: string;
  order: number;
  fail: number;
  reply: number;
  style: string;
  across: string;
  input: string;
  records: { output: string; edits: [number, number, string, string][] }[];
}
const [dir] = process.argv.slice(2);
assert(dir);
install();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { salts } = await import("./panel.ts");
const config = resolveConfig({}, { salt: salts[0]! });
const examples: Example[] = JSON.parse(readFileSync(dir + "/paste-examples.json", "utf8"));
const replay = async (
  input: string,
  edits: Example["records"][number]["edits"],
  types: string[],
) => {
  assert.equal(types.length, edits.length);
  const spans: Span[] = edits.map(([start, end], i) => {
    const type = types[i]!;
    assert(type === "person" || type === "org");
    return {
      start,
      end,
      text: input.slice(start, end),
      type,
      detector: type,
      source: "semantic",
      score: 1,
    };
  });
  const result = await inject(spans, () => scrub(input, { config }));
  return result.output;
};
const results = [];
for (const { id, input, order, fail, reply, records, style, across } of examples) {
  if (style !== "full") continue;
  const lines = input.split("\n");
  assert.equal(lines.length, 4);
  const b = lines.slice(0, 3).join("\n");
  const c = lines[3]!;
  const [before, replyOnly, joint] = records;
  assert(before && replyOnly && joint);
  const original = before.edits.concat(replyOnly.edits).map((e) => e[2]);
  const combined = joint.edits.map((e) => e[2]);
  const separate = async (types: string[]) => {
    const first = await replay(b, before.edits, types.slice(0, 3));
    const second = await replay(c, replyOnly.edits, types.slice(3));
    return first + "\n" + second;
  };
  assert.equal(original.length, 4);
  assert.equal(combined.length, 4);
  const originalText = before.output + "\n" + replyOnly.output;
  assert.equal(await separate(original), originalText);
  assert.equal(await replay(input, joint.edits, combined), joint.output);
  const boundaries = before.edits.map(([s, e]) => [s, e]);
  boundaries.push(...replyOnly.edits.map(([s, e]) => [b.length + 1 + s, b.length + 1 + e]));
  assert.deepEqual(
    boundaries,
    joint.edits.map(([s, e]) => [s, e]),
  );
  const forward = (await separate(combined)) === joint.output;
  const backward = (await replay(input, joint.edits, original)) === originalText;
  const changed = original.flatMap((type, i) => (type === combined[i] ? [] : [i]));
  const singles = [];
  for (const i of changed) {
    const swap = original.slice();
    swap[i] = combined[i]!;
    singles.push({ i, output: await separate(swap) });
  }
  results.push({ id, order, fail, reply, across, original, combined, forward, backward, singles });
}
json(dir, "types", results);
