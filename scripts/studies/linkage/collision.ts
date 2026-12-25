import { en } from "@faker-js/faker";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { json } from "../revision/tables.ts";
import { families, panel, salts } from "./panel.ts";

const lists = () => {
  const full = families.flatMap(panel).flatMap((r) => r.names);
  const given = [...new Set(full.map((n) => n.split(" ")[0]!))];
  const english = [
    ...new Set(
      Object.values(en.person!.first_name!)
        .flat()
        .filter((n) => /^[A-Z][a-z]{2,}$/.test(n)),
    ),
  ].sort((a, b) => a.localeCompare(b, "en"));
  assert.deepEqual([given.length, english.length, new Set(full).size], [204, 3180, 216]);
  return { given, english, full };
};

const line = (name: string) =>
  name.includes(" ") ? 'full_name="' + name + '"' : "first_name=" + name;
const field = (result: ScrubResult, start: number, text: string) => {
  const edit = result.replacements.find(
    (r) => r.sourceStart === start && r.sourceEnd === start + text.length,
  );
  return edit?.fake;
};
const projection = (frequencies: number[], size: number) => {
  const n = frequencies.length - 1;
  let sum = 0;
  for (const matches of frequencies) {
    let miss = 1;
    for (let i = 0; i < size; i++) miss *= (n - i - matches) / (n - i);
    sum += 1 - miss;
  }
  return sum / frequencies.length;
};
export const opportunities = async (salt: string) => {
  const config = resolveConfig({}, { salt });
  const summary = [],
    pairs = [];
  for (const [pool, words] of Object.entries(lists())) {
    const counts = words.map(() => 0);
    const lookup = new Map(words.map((w, i) => [w, i]));
    let eligible = 0;
    for (const [source, word] of words.entries()) {
      const input = line(word);
      const result = await scrub(input, { config });
      const fake = field(result, input.indexOf(word), word);
      if (!fake) continue;
      eligible++;
      const target = lookup.get(fake);
      if (target === undefined) continue;
      assert.notEqual(source, target);
      counts[target] = counts[target]! + 1;
      let neighbor = (target + 1) % words.length;
      if (neighbor === source) neighbor = (neighbor + 1) % words.length;
      for (const index of [target, neighbor]) {
        const visible = words[index]!;
        pairs.push({ pool, source, index, word, visible, hit: index === target });
      }
    }
    const adjustable = counts.filter((c) => c > 0).length;
    const projected = [1, 8, 32, 64].map((size) => projection(counts, size));
    summary.push({
      pool,
      n: words.length,
      eligible,
      opportunities: counts.reduce((a, b) => a + b),
      targets: adjustable,
      projected,
      hash: digest(words),
    });
  }
  return { pairs, summary };
};

type Pair = Awaited<ReturnType<typeof opportunities>>["pairs"][number];
const requests = ({ word, visible }: Pair, salt: string) => {
  const first = line(word);
  const both = first + "\n" + line(visible);
  return [
    { input: first, overrides: { salt }, forget: true },
    { input: both, overrides: { salt }, forget: true },
    { input: both, overrides: { salt, keep: [visible] }, forget: true },
  ];
};
export const collisionBatch = async (salt: string) => {
  const { pairs } = await opportunities(salt);
  return pairs.flatMap((pair) => requests(pair, salt));
};

const inspect = (pair: Pair, results: ScrubResult[]) => {
  const { word, visible } = pair;
  const [alone, base, kept] = results;
  assert(alone && base && kept);
  const first = line(word);
  const input = first + "\n" + line(visible);
  verifyEdits(first, alone);
  verifyEdits(input, base);
  verifyEdits(input, kept);
  const pos = first.indexOf(word);
  const start = input.lastIndexOf(visible);
  const fake = field(alone, pos, word);
  const before = field(base, pos, word);
  const after = field(kept, pos, word);
  const selected = field(base, start, visible);
  const eligible = Boolean(before && selected);
  const restored = kept.output.split("\n")[1] === line(visible);
  const collision = eligible && restored && before !== visible && after === visible;
  return {
    alone: Number(fake === visible),
    eligible: Number(eligible),
    restored: Number(restored),
    privateCovered: Number(Boolean(after)),
    collision: Number(collision),
    splice: Number(eligible && before === visible),
  };
};

if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const summary = [],
    lines = [
      "salt,pool,source,index,hit,mode,alone,eligible,restored,privateCovered,collision,splice",
    ],
    receipts = [];
  for (const [i, salt] of salts.entries()) {
    const data = await opportunities(salt);
    summary.push(...data.summary.map((s) => ({ salt: i, ...s })));
    const batch = data.pairs.flatMap((pair) => requests(pair, salt));
    const { results, ...receipt } = JSON.parse(
      readFileSync(dir + "/collision-" + salt + ".json", "utf8"),
    ) as { results: ScrubResult[]; inputs: string; outputs: string };
    assert.equal(receipt.inputs, digest(batch));
    assert.equal(receipt.outputs, digest(results));
    assert.equal(results.length, batch.length);
    receipts.push({ ...receipt, count: batch.length, salt });
    for (const [j, pair] of data.pairs.entries()) {
      const rules = await Promise.all(
        requests(pair, salt).map(({ input, overrides }) =>
          scrub(input, { config: resolveConfig({}, overrides) }),
        ),
      );
      for (const [mode, replies] of [
        ["rules", rules],
        ["worker", results.slice(3 * j, 3 * j + 3)],
      ] as const) {
        lines.push(
          [
            i,
            pair.pool,
            pair.source,
            pair.index,
            Number(pair.hit),
            mode,
            ...Object.values(inspect(pair, replies)),
          ].join(","),
        );
      }
    }
  }
  json(out, "collision", { summary, receipts });
  writeFileSync(out + "/collisions.csv", lines.join("\n") + "\n", { flag: "wx" });
}
