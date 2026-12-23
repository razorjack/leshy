import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { digest } from "../../climb/score.ts";
import { display, tmux } from "../transfer/pane.ts";
import { emissions, codes } from "../transfer/programs.ts";
import { scenarios, settings } from "./fixtures.ts";
import { json } from "./tables.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const verified = JSON.parse(readFileSync("docs/research/transfer/worker.json", "utf8")) as {
  name: string;
  outputs: string;
}[];
const { results } = JSON.parse(readFileSync(dir + "/worker-grep.json", "utf8")) as {
  results: { output: string }[];
};
assert.equal(digest(results), verified.find((r) => r.name === "grep")!.outputs);
const grep = emissions("grep").flat();
assert.equal(grep.length, results.length);
const occupied = ".".repeat(480) + "\r";
const sentinel = "previous record";
const intact = new RegExp("\x1b" + String.raw`\[(?:K|[\d;]*m)`, "gu");
const fragments = [];
for (const [index, { output }] of results.entries()) {
  const raw = output.replaceAll(intact, "");
  if (!raw.includes("\x1b")) continue;
  const match = new RegExp("\x1b" + String.raw`\[(S|975 K|274 K)`, "u").exec(output);
  assert(match);
  const control = output.replace(match[0], match[1]!);
  assert(!/\p{Cc}/u.test(control.replaceAll(intact, "")));
  for (const prefix of ["", occupied]) {
    const original = display([sentinel, prefix + output]);
    const paired = display([sentinel, prefix + control]);
    const [before, line] = original.map(stripVTControlCharacters);
    const [prior, expected] = paired.map(stripVTControlCharacters);
    assert.equal(prior, sentinel);
    const id = grep[index]!.id;
    fragments.push({
      index,
      id,
      occupied: Boolean(prefix),
      suffix: match[1],
      earlier: before !== prior,
      current: line !== expected,
      actual: digest(original),
      comparison: digest(paired),
      example: id === "a14" ? { output, control, original, paired } : undefined,
    });
  }
}
const conditions = [];
for (const prefix of ["", occupied]) {
  const pairs = grep.map(({ input }, index) => {
    const opening = "\x1b[" + codes[index < 192 ? 0 : 1] + "m";
    const erase = "\x1b[K",
      reset = "\x1b[m";
    const substitute = input.replaceAll(opening + erase, reset + opening).replaceAll(erase, reset);
    assert.equal(input.length, substitute.length);
    return [prefix + input, prefix + substitute];
  });
  const lines = display(pairs.flat());
  const different = pairs.filter((_, i) => lines[2 * i] !== lines[2 * i + 1]).length;
  conditions.push({
    occupied: Boolean(prefix),
    different,
    total: pairs.length,
    screen: digest(lines),
    sample: lines.slice(0, 2),
  });
}
const screens = [];
for (const suite of ["old", "new", "substitutions"]) {
  const fresh = scenarios(suite);
  for (let i = 0; i < fresh.length; i += 96) {
    const cases = fresh.slice(i, i + 96);
    const groups = cases.map(({ row }) => {
      const { cells, singles } = settings(row);
      return [...cells, ...singles.flat()];
    });
    const requests = groups.flat();
    const result = display(requests);
    let position = 0;
    for (const [j, { row }] of cases.entries()) {
      const n = row.input.split("\n").length;
      const a = result.slice(position, position + n);
      const count = groups[j]!.length;
      for (let k = 1; k < count; k++)
        assert.deepEqual(a, result.slice(position + k * n, position + (k + 1) * n));
      position += count * n;
    }
    assert.equal(position, result.length);
    screens.push({ suite, offset: i, documents: requests.length, screen: digest(result) });
  }
}
json(out, "state", { version: tmux("-V").trim(), fragments, conditions, screens });
