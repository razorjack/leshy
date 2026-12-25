import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { install, intervene } from "./owners-hook.ts";

interface Sequence {
  ids: number[];
  labels: string[];
}
interface Study {
  salt: string;
  replay: { observed: Sequence[] };
  triples: { first: number; second: number; third: number; control: number }[];
}
const [out] = process.argv.slice(2);
assert(out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
check();
const { resolveConfig } = await import("../../../src/core/config.ts");
const { bundles } = await import("./roster.ts");
const { json } = await import("../revision/tables.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const source: Study[] = JSON.parse(readFileSync(out + "/cascade.json", "utf8"));
const results = [];
for (const { salt, replay, triples } of source) {
  if (!triples.length) continue;
  const config = resolveConfig({}, { salt });
  const cards = bundles(salt).find((b) => b.policy === "persistent" && b.style === "last")!.tickets;
  const render = async (ids: number[], settings: { occupy?: string; skip?: string } = {}) => {
    const input = ids.map((i) => cards[i]!.input).join("\n");
    const result = await intervene(settings, () => scrub(input, { config }));
    verifyEdits(input, result);
    const expected = ids.map((i) => cards[i]!.marks[0]!.text);
    assert.deepEqual(
      result.replacements.map((e) => input.slice(e.sourceStart, e.sourceEnd)),
      expected,
    );
    assert(result.replacements.every((e) => e.type === "person"));
    return result;
  };
  const labels = (r: ScrubResult) => r.replacements.map((e) => e.fake);
  const runs = new Map<string, string[]>();
  for (const { ids, labels: observed } of replay.observed) {
    const baseline = labels(await render(ids));
    assert.deepEqual(baseline, observed);
    runs.set(ids.join("."), baseline);
  }
  for (const { first, second, third, control } of triples) {
    const ids = [first, second, third];
    const names = ids.map((i) => cards[i]!.marks[0]!.text);
    const isolated = ids.map((i) => runs.get(String(i))![0]!);
    const [one, two, three] = isolated;
    assert(one && two && three && one === two && two !== three);
    const together = runs.get(ids.join("."))!;
    const shorter = ids.slice(1);
    const controlName = runs.get(String(control))![0]!;
    const skipFirst = labels(await render(ids, { skip: one }));
    const skipSecond = labels(await render(ids, { skip: three }));
    const addFirst = labels(await render(shorter, { occupy: one }));
    const addSecond = labels(await render([third], { occupy: three }));
    const placebo = labels(await render(shorter, { occupy: controlName }));
    results.push({
      salt,
      ids,
      names,
      isolated,
      together,
      skipFirst,
      skipSecond,
      addFirst,
      addSecond,
      placebo,
      checked: replay.observed.length,
    });
  }
}
json(out, "owners", results);
