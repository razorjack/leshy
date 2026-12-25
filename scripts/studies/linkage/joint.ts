import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import { record, requestKey, salts, type Ticket } from "./panel.ts";
import { bundles, load } from "./roster.ts";
import { view } from "./score.ts";
import { search } from "./search.ts";

const indices = Array.from({ length: 128 }, (_, i) => i);
export const groups = Array.from({ length: 16 }, (_, i) => {
  const keys = indices.map((actor) => digest(["partition", i, actor]));
  const ordered = [...indices].sort((a, b) => keys[a]!.localeCompare(keys[b]!));
  return Array.from({ length: 4 }, (_, j) => ordered.slice(32 * j, 32 * j + 32));
}).flat();
const directories = (salt: string) =>
  bundles(salt)
    .filter((b) => b.policy === "persistent")
    .flatMap(({ style, tickets }) =>
      groups.map((actors, group) => {
        const cards = actors.map((i) => tickets[i]!);
        const slots = cards.map((t) => ({ ...t.marks[0]!, template: t.templates[0]! }));
        const forward = record("A", slots);
        assert.equal(forward.input, cards.map((t) => t.input).join("\n"));
        return { style, group, actors, cards, forward, reverse: record("A", [...slots].reverse()) };
      }),
    );
export const jointBatch = (salt: string) =>
  directories(salt).flatMap(({ forward, reverse }) =>
    [forward, reverse].map(({ input }) => ({ input, overrides: { salt }, forget: true })),
  );

const cardValues = (ticket: Ticket, result: ScrubResult) => {
  const { values, coverage } = view(ticket, result);
  const lines = result.output.split("\n");
  return ticket.marks.map((mark, i) => {
    const exact = result.replacements.some(
      (r) => r.type === "person" && r.sourceStart === mark.start && r.sourceEnd === mark.end,
    );
    if (exact) assert.equal(coverage[i], "1");
    return {
      value: values[i]!,
      raw: values[i] ? lines[i]! : "",
      state: exact ? "e" : coverage[i]!,
    };
  });
};
const score = (dir: string, salt: string, cards: string[], queries: string[]) => {
  const { index, receipt: solo } = load(dir, "roster", salt);
  const batch = jointBatch(salt);
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/joint-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    version: string;
    results: ScrubResult[];
  };
  assert.equal(receipt.version, solo.version);
  assert.equal(receipt.inputs, digest(batch));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(results.length, batch.length);
  const i = salts.indexOf(salt);
  const vocabulary = new Map<string, number>();
  const encode = (value: string) => {
    if (!value) return "-";
    if (!vocabulary.has(value)) vocabulary.set(value, vocabulary.size);
    return vocabulary.get(value)!.toString(36);
  };
  for (const [j, row] of directories(salt).entries()) {
    const single = row.cards.flatMap((t) => cardValues(t, index.get(requestKey(t, salt))!));
    const joint = cardValues(row.forward, results[2 * j]!);
    const reverse = cardValues(row.reverse, results[2 * j + 1]!).reverse();
    const changes = (a: typeof single, b: typeof single) =>
      a
        .map(({ raw }, k) => {
          if (!raw || !b[k]!.raw) return "-";
          return Number(raw !== b[k]!.raw);
        })
        .join("");
    const fields = [...single, ...joint, ...reverse];
    const states = fields.map((f) => f.state).join("");
    const labels = fields.map((f) => encode(f.value)).join(".");
    cards.push(
      [
        i,
        row.style,
        row.group,
        row.actors.join("."),
        states,
        labels,
        changes(single, joint),
        changes(joint, reverse),
      ].join(","),
    );
  }
  for (const { id, style, tickets, policy } of bundles(salt)) {
    if (policy !== "query") continue;
    const values = tickets.map((t) => {
      const result = index.get(requestKey(t, salt))!;
      const { state } = cardValues(t, result)[0]!;
      return { state, labels: search([result.output], vocabulary) };
    });
    queries.push(
      [
        i,
        style,
        id,
        values.map((v) => v.state).join(""),
        values.map((v) => v.labels).join("."),
      ].join(","),
    );
  }
  return { salt, ...receipt, count: batch.length, cards: solo.outputs };
};

if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const cards = ["salt,style,group,actors,states,labels,joined,reversed"];
  const queries = ["salt,style,id,states,matches"];
  json(
    out,
    "joint",
    salts.map((s) => score(dir, s, cards, queries)),
  );
  writeFileSync(out + "/joint-cards.csv", cards.join("\n") + "\n", { flag: "wx" });
  writeFileSync(out + "/joint-queries.csv", queries.join("\n") + "\n", { flag: "wx" });
}
