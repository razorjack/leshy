import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { json } from "../revision/tables.ts";
import { field, line, lists } from "./collision.ts";
import { salts } from "./panel.ts";

const choose = (n: number, k: number) => {
  let total = 1n;
  for (let i = 1; i <= k; i++) total = (total * BigInt(n + 1 - i)) / BigInt(i);
  return total;
};

export const duplicateGroups = (sizes: number[], k: number) => {
  const count = sizes.reduce((a, b) => a + b, 0);
  assert(k > 0 && k <= count);
  const ways = Array<bigint>(k + 1).fill(0n);
  ways[0] = 1n;
  // A group with distinct displays takes at most one source from each class.
  for (const size of sizes)
    for (let i = k; i >= 1; i--) ways[i] = ways[i]! + ways[i - 1]! * BigInt(size);
  const total = choose(count, k);
  const duplicates = total - ways[k]!;
  return {
    k,
    total: String(total),
    duplicates: String(duplicates),
    fraction: Number(duplicates) / Number(total),
  };
};

const predictions = async (dir: string, salt: string) => {
  const name = "isolated-" + salt;
  const path = dir + "/" + name + ".json";
  const pools = lists();
  if (existsSync(path)) {
    const row = JSON.parse(readFileSync(path, "utf8")) as {
      names: string;
      predictions: string;
      values: string[][];
    };
    assert.equal(row.names, digest(pools));
    assert.equal(row.predictions, digest(row.values));
    return row.values;
  }
  const config = resolveConfig({}, { salt });
  const values = [];
  for (const words of Object.values(pools)) {
    const displays = [];
    for (const word of words) {
      const input = line(word);
      const result = await scrub(input, { config });
      const fake = field(result, input.indexOf(word), word);
      assert(fake && result.output === input.replace(word, fake));
      displays.push(fake);
    }
    values.push(displays);
  }
  json(dir, name, { names: digest(pools), predictions: digest(values), values }, true);
  return values;
};

const pairs = (displays: string[]) => {
  const index = new Map<string, number[]>();
  for (const [i, value] of displays.entries()) {
    if (!index.has(value)) index.set(value, []);
    index.get(value)!.push(i);
  }
  const hits = [];
  for (const [x, value] of displays.entries())
    for (const y of index.get(value)!) if (y > x) hits.push({ x, y });
  return { hits, sizes: [...index.values()].map((g) => g.length).sort((a, b) => b - a) };
};
const select = (pool: string, displays: string[]) => {
  const { hits } = pairs(displays);
  const chosen = pool === "english" ? hits.slice(0, 128) : hits;
  assert(new Set(displays).size > 1);
  return chosen.flatMap(({ x, y }) => {
    let z = (y + 1) % displays.length;
    while (displays[z] === displays[x]) z = (z + 1) % displays.length;
    return [
      { x, y, hit: 1 },
      { x, y: z, hit: 0 },
    ];
  });
};
const joint = (a: string, b: string) => line(a) + "\n" + line(b);
const design = async (dir: string, salt: string) => {
  const values = await predictions(dir, salt);
  return Object.entries(lists()).map(([pool, words], i) => {
    const displays = values[i]!;
    assert.equal(words.length, displays.length);
    return { pool, words, displays, chosen: select(pool, displays) };
  });
};
export const orderBatch = async (dir: string, salt: string) => {
  const pools = await design(dir, salt);
  const inputs = pools.flatMap(({ words, chosen }) => [
    ...words.map(line),
    ...chosen.flatMap(({ x, y }) => [joint(words[x]!, words[y]!), joint(words[y]!, words[x]!)]),
  ]);
  return [...new Set(inputs)].map((input) => ({ input, overrides: { salt }, forget: true }));
};

const observe = (a: string, b: string, result: ScrubResult) => {
  const input = joint(a, b);
  const first = field(result, input.indexOf(a), a);
  const second = field(result, input.lastIndexOf(b), b);
  if (
    !first ||
    !second ||
    result.output !== line(a).replace(a, first) + "\n" + line(b).replace(b, second)
  )
    return;
  return { first, second };
};
const decision = (target: string, own: string, other: string) => {
  if (own === other) return "-";
  if (target === own) return "c";
  return target === other ? "w" : "-";
};
const score = async (dir: string, salt: string, lines: string[]) => {
  const batch = await orderBatch(dir, salt);
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/order-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    version: string;
    results: ScrubResult[];
  };
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(batch));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(batch.length, results.length);
  const index = new Map(
    batch.map(({ input }, i) => {
      const result = results[i]!;
      verifyEdits(input, result);
      assert.equal(result.replacements.length, input.split("\n").length);
      assert(result.replacements.every((edit) => edit.type === "person"));
      return [input, result] as const;
    }),
  );
  const pools = [];
  for (const { pool, words, displays, chosen } of await design(dir, salt)) {
    const actual = words.map((word) => {
      const input = line(word);
      const result = index.get(input)!;
      const fake = field(result, input.indexOf(word), word);
      assert(fake && result.output === input.replace(word, fake));
      return fake;
    });
    const { hits, sizes } = pairs(actual);
    const groups = [2, 8, 32, 64].map((k) => duplicateGroups(sizes, k));
    assert.equal(String(hits.length), groups[0]!.duplicates);
    const histogram = Object.fromEntries(
      [...new Set(sizes)].map((n) => [n, sizes.filter((s) => s === n).length]),
    );
    const disagreements = actual.filter((fake, i) => fake !== displays[i]).length;
    pools.push({
      pool,
      n: words.length,
      disagreements,
      classes: sizes.length,
      histogram,
      groups,
      selected: chosen.length,
    });
    for (const { x, y, hit } of chosen) {
      const a = words[x]!,
        b = words[y]!;
      const ab = observe(a, b, index.get(joint(a, b))!);
      const ba = observe(b, a, index.get(joint(b, a))!);
      const target = actual[x]!;
      const outcome =
        ab && ba
          ? [
              decision(target, ab.first, ab.second),
              decision(target, ba.second, ba.first),
              Number(ab.first !== ba.second),
              Number(ab.second !== ba.first),
            ]
          : ["?", "?", "?", "?"];
      lines.push(
        [salts.indexOf(salt), pool, x, y, hit, Number(target === actual[y]), ...outcome].join(","),
      );
    }
  }
  const personEdits = results.reduce((sum, result) => sum + result.replacements.length, 0);
  return { salt, ...receipt, count: batch.length, personEdits, pools };
};

if (import.meta.main) {
  const [dir, out, mode] = process.argv.slice(2);
  assert(dir && out);
  const lines = ["salt,pool,x,y,hit,same,first,second,changeX,changeY"];
  const receipts = [];
  for (const salt of salts) {
    if (mode === "prepare") console.log(salt, (await orderBatch(dir, salt)).length);
    else receipts.push(await score(dir, salt, lines));
  }
  if (mode !== "prepare") {
    json(out, "order", receipts);
    writeFileSync(out + "/order.csv", lines.join("\n") + "\n", { flag: "wx" });
  }
}
