import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import { record, requestKey, salts, type Ticket } from "./panel.ts";
import { bundles, load } from "./roster.ts";
import { view } from "./score.ts";

const extract = (ticket: Ticket, result: ScrubResult) => {
  const { values } = view(ticket, result);
  return ticket.marks.map((mark, i) => {
    const edit = result.replacements.find(
      (e) => e.sourceStart === mark.start && e.sourceEnd === mark.end,
    );
    return edit?.type === "person" && values[i] ? edit.fake : null;
  });
};

const directory = (dir: string, salt: string) => {
  const { index } = load(dir, "roster", salt);
  const items = bundles(salt).find((b) => b.policy === "persistent" && b.style === "last")!.tickets;
  const displays = items.map((t) => {
    const value = extract(t, index.get(requestKey(t, salt))!)[0];
    assert(value);
    return value;
  });
  const ticket = (ids: number[]) =>
    record(
      "A",
      ids.map((i) => ({ ...items[i]!.marks[0]!, template: items[i]!.templates[0]! })),
    );
  const pairs = [];
  for (const [a, first] of displays.entries())
    for (const [b, second] of displays.entries())
      if (a !== b && first === second) pairs.push([a, b]);
  return { displays, ticket, pairs };
};
type Directory = ReturnType<typeof directory>;
const requests = (d: Directory, salt: string, rows: number[][]) =>
  rows.map((ids) => ({ input: d.ticket(ids).input, overrides: { salt }, forget: true }));
const read = (dir: string, salt: string, family: string, d: Directory, rows: number[][]) => {
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/" + family + "-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    version: string;
    results: ScrubResult[];
  };
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(requests(d, salt, rows)));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(results.length, rows.length);
  const observed = rows.map((ids, i) => ({ ids, labels: extract(d.ticket(ids), results[i]!) }));
  return { receipt: { ...receipt, count: rows.length }, observed };
};
export const orders = (ids: number[]): number[][] =>
  ids.flatMap((i) => [[i], ...orders(ids.filter((j) => j !== i)).map((rest) => [i, ...rest])]);
const expand = (dir: string, salt: string, d: Directory) => {
  const pairs = read(dir, salt, "ties", d, d.pairs);
  const triples = [];
  for (const { ids, labels } of pairs.observed) {
    const first = ids[0]!,
      second = ids[1]!;
    if (!labels[1] || labels[1] === d.displays[second]) continue;
    for (const [third, label] of d.displays.entries()) {
      if (label !== labels[1]) continue;
      const control = d.displays.findIndex((v) => v !== label && v !== d.displays[first]);
      assert(control >= 0);
      triples.push({ first, second, third, control });
    }
  }
  const cases = triples.flatMap(({ first, second, third, control }) => [
    ...orders([first, second, third]),
    ...orders([control, second, third]),
  ]);
  const rows = [...new Map(cases.map((ids) => [ids.join("."), ids])).values()];
  return { pairs, triples, rows };
};
export const cascadeBatch = (dir: string, family: string, salt: string) => {
  const d = directory(dir, salt);
  return requests(d, salt, family === "ties" ? d.pairs : expand(dir, salt, d).rows);
};
const score = (dir: string, salt: string) => {
  const d = directory(dir, salt);
  const { pairs, triples, rows } = expand(dir, salt, d);
  const replay = read(dir, salt, "cascade", d, rows);
  const index = new Map(replay.observed.map((o) => [o.ids.join("."), o.labels]));
  const outcomes = triples.flatMap(({ first, second, third, control }) =>
    [first, control].map((a) => {
      const labels = (...ids: number[]) => index.get(ids.join("."))!;
      const original = d.displays[third]!;
      assert.equal(labels(third)[0], original);
      const both = labels(a, second, third);
      const single = [labels(a, third)[1], labels(second, third)[1]];
      const eligible = [...both, ...labels(a, third), ...labels(second, third)].every(Boolean);
      const indirect = eligible && single.every((v) => v === original) && both[2] !== original;
      return {
        a,
        second,
        third,
        control: a === control,
        original,
        both,
        single,
        eligible,
        indirect,
      };
    }),
  );
  return { salt, pairs, triples, replay, outcomes };
};
if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  json(
    out,
    "cascade",
    salts.map((s) => score(dir, s)),
  );
}
