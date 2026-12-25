import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import {
  families,
  last,
  namespace,
  panel,
  record,
  requestKey,
  requests,
  salts,
  type Ticket,
} from "./panel.ts";
import { search, surrounding } from "./search.ts";
import { view } from "./score.ts";

const layouts = families.flatMap(panel);
const actors = () => {
  const ordered = layouts
    .flatMap((item) => item.names)
    .sort((a, b) => digest(a).localeCompare(digest(b)));
  const seen = new Set<string>();
  const names = ordered
    .filter((name) => {
      const key = last(name).normalize("NFC").toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 128);
  assert.equal(names.length, 128);
  return names;
};
const names = actors();
export const bundles = (salt: string) => {
  const rows = [];
  for (const short of [false, true]) {
    const style = short ? "last" : "full";
    const template = short ? 'last_name="@@"' : 'full_name="@@"';
    const cards = names.map((full) => record("A", [{ full, short, template }]));
    for (const policy of ["persistent", "incident"] as const) {
      rows.push({ id: "cards", style, policy, key: namespace(salt, policy, "A"), tickets: cards });
    }
    for (const layout of layouts) {
      const tickets = names.map((full) => record("C", [{ template: layout.follow, full, short }]));
      rows.push({ id: layout.id, style, policy: "query", key: salt, tickets });
    }
  }
  return rows;
};
export const rosterBatch = (salt: string) => {
  const rows = bundles(salt).flatMap(({ key, tickets }) =>
    tickets.map(({ input }) => ({ input, overrides: { salt: key }, forget: true })),
  );
  return [...new Map(rows.map((row) => [JSON.stringify(row), row])).values()];
};
const extract = (ticket: Ticket, result: ScrubResult) => {
  const { values, coverage } = view(ticket, result);
  const mark = ticket.marks[0]!;
  const person = result.replacements.some(
    (r) => r.type === "person" && r.sourceStart === mark.start && r.sourceEnd === mark.end,
  );
  if (person) assert.equal(coverage, "1");
  return {
    value: values[0]!,
    state: person ? "e" : coverage,
    output: result.output,
    context: surrounding(mark, result),
  };
};
interface Batch {
  inputs: string;
  outputs: string;
  version: string;
  results: ScrubResult[];
}
export const load = (dir: string, family: string, salt: string) => {
  const rows = family === "roster" ? rosterBatch(salt) : requests(panel(family), salt);
  const { results, ...receipt }: Batch = JSON.parse(
    readFileSync(dir + "/" + family + "-" + salt + ".json", "utf8"),
  );
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(rows));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(results.length, rows.length);
  const index = new Map(
    rows.map((row, i) => [JSON.stringify([row.overrides.salt, row.input]), results[i]!]),
  );
  assert.equal(index.size, rows.length);
  return { index, receipt: { ...receipt, salt, count: rows.length } };
};
const score = (dir: string, salt: string, lines: string[]) => {
  const { index, receipt } = load(dir, "roster", salt);
  let overlap = 0;
  for (const family of families) {
    for (const [key, result] of load(dir, family, salt).index) {
      if (!index.has(key)) continue;
      assert.deepEqual(index.get(key), result);
      overlap++;
    }
  }
  assert(overlap > 0);
  // Preserve equality across releases within a salt without retaining display strings.
  const ids = new Map<string, number>();
  const encode = (value: string) => {
    if (!value) return "-";
    if (!ids.has(value)) ids.set(value, ids.size);
    return ids.get(value)!.toString(36);
  };
  const groups = bundles(salt);
  const cards = new Map<string, number>();
  for (const { id, style, policy, key, tickets } of [
    ...groups.filter((g) => g.id === "cards"),
    ...groups.filter((g) => g.id !== "cards"),
  ]) {
    const fields = tickets.map((ticket) => extract(ticket, index.get(requestKey(ticket, key))!));
    const states = fields.map((f) => f.state).join("");
    const displays = (tail: boolean) =>
      fields.map((f) => encode(tail ? last(f.value) : f.value)).join(".");
    const emit = (shape: string, tail: boolean) => {
      const labels = displays(tail);
      if (id === "cards") {
        for (const [value, token] of ids) cards.set(value, token);
        lines.push([salts.indexOf(salt), id, shape, policy, states, labels, "", ""].join(","));
        return;
      }
      const anywhere = fields.map((f) => search([f.output], cards)).join(".");
      const context = fields.map((f) => search(f.context, cards)).join(".");
      lines.push(
        [salts.indexOf(salt), id, shape, policy, states, labels, anywhere, context].join(","),
      );
    };
    emit(style, false);
    if (id === "cards" && style === "full") emit("tail", true);
  }
  return { ...receipt, overlap };
};
if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const lines = ["salt,id,style,policy,states,displays,anywhere,context"];
  const receipts = salts.map((salt) => score(dir, salt, lines));
  json(out, "roster", { namesHash: digest(names), receipts });
  writeFileSync(out + "/roster.csv", lines.join("\n") + "\n", { flag: "wx" });
}
