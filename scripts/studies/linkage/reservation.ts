import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { arms, install, lower, run } from "./reservation-hook.ts";

const [dir, out, mode] = process.argv.slice(2);
assert(mode === undefined || mode === "word");
const interventions = mode ? (["original", "word"] as const) : arms;
assert(dir && out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
check();
const { resolveConfig } = await import("../../../src/core/config.ts");
const { digest } = await import("../../climb/score.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { salts } = await import("./panel.ts");
const { candidates, field, line, requests } = await import("./collision.ts");

const shape = (r: ScrubResult) =>
  r.replacements.map((e) => [e.sourceStart, e.sourceEnd, e.type, e.detector]);
type Pair = Awaited<ReturnType<typeof candidates>>["pairs"][number];
interface Case {
  salt: string;
  pair: Pair;
  base: ScrubResult;
  alone: ScrubResult;
  archived: ScrubResult;
  uppercase: boolean;
}
const assess = async ({ salt, pair, alone, base, archived, uppercase }: Case) => {
  const { word, visible } = pair;
  const first = line(word);
  const label = uppercase ? visible.toUpperCase() : visible;
  const input = first + "\n" + line(label);
  const config = resolveConfig({}, { salt, keep: [label] });
  const fresh = uppercase
    ? await run("original", () => scrub(input, { config: { ...config, keep: [] } }))
    : base;
  verifyEdits(input, fresh);
  verifyEdits(first, alone);
  const get = (result: ScrubResult) => field(result, first.indexOf(word), word);
  const before = get(fresh);
  const selected = field(fresh, input.lastIndexOf(label), label);
  const eligible = Boolean(before && selected);
  const rows = [];
  let original: ScrubResult | undefined;
  for (const arm of interventions) {
    const kept = await run(arm, () => scrub(input, { config }));
    const deleted = await run(arm, () => scrub(first, { config }));
    verifyEdits(input, kept);
    verifyEdits(first, deleted);
    if (arm === "original") {
      original = kept;
      if (!uppercase) assert.deepEqual(kept, archived);
    }
    assert(original);
    assert.deepEqual(shape(kept), shape(original));
    assert.deepEqual(shape(deleted), shape(alone));
    const after = get(kept);
    const restored = kept.output.split("\n")[1] === line(label);
    const valid = eligible && restored && Boolean(after);
    const count = (test: boolean) => Number(valid && test);
    rows.push(
      [
        salts.indexOf(salt),
        pair.pool,
        pair.source,
        pair.index,
        Number(pair.hit),
        Number(uppercase),
        arm,
        Number(eligible),
        Number(restored),
        Number(Boolean(after)),
        Number(valid),
        count(Boolean(after && lower(after) === lower(label))),
        count(before !== after),
        count(get(original) !== after),
        Number(deleted.output !== alone.output),
      ].join(","),
    );
  }
  return rows;
};
const lines = [
  "salt,pool,source,index,hit,upper,arm,eligible,restored,covered,valid,duplicate,changed,intervention,stale",
];
for (const salt of salts) {
  const { pairs } = await candidates(dir, salt);
  const control = JSON.parse(readFileSync(dir + "/rules-" + salt + ".json", "utf8")) as {
    inputs: string;
    outputs: string;
    results: ScrubResult[];
  };
  assert.equal(control.inputs, digest(pairs.flatMap((pair) => requests(pair, salt))));
  assert.equal(control.outputs, digest(control.results));
  let english = 0;
  for (const [j, pair] of pairs.entries()) {
    if (pair.pool === "english" && pair.hit) english++;
    if (pair.pool === "english" && english > 128) continue;
    const [alone, base, archived] = control.results.slice(3 * j, 3 * j + 3);
    assert(alone && base && archived);
    for (const uppercase of [false, true]) {
      lines.push(...(await assess({ salt, pair, base, alone, archived, uppercase })));
    }
  }
  console.log(salt, lines.length - 1);
}
const file = mode ? "/word.csv" : "/reservation.csv";
writeFileSync(out + file, lines.join("\n") + "\n", { flag: "wx" });
