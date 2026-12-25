import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { mask } from "../transfer/incidents.ts";
import { json } from "../revision/tables.ts";
import { salts, type Ticket } from "./panel.ts";
import { search } from "./search.ts";
import { view } from "./score.ts";
import { transferPanel, transferBatch } from "./transfer.ts";

const directory = (t: Ticket, result: ScrubResult) => {
  const { values, coverage } = view(t, result);
  return t.marks.map((mark, i) => {
    const exact = result.replacements.some(
      (e) => e.sourceStart === mark.start && e.sourceEnd === mark.end && e.type === "person",
    );
    if (exact) assert.equal(coverage[i], "1");
    return { value: values[i]!, state: exact ? "e" : coverage[i]! };
  });
};
const state = (input: string, mark: { start: number; end: number }, result: ScrubResult) => {
  const bits = mask(input, mark, result);
  if (!bits.includes("1")) return "0";
  if (bits.includes("0")) return "p";
  return result.replacements.some(
    (e) => e.sourceStart === mark.start && e.sourceEnd === mark.end && e.type === "person",
  )
    ? "e"
    : "1";
};
const score = (dir: string, salt: string, cards: string[], queries: string[]) => {
  const batch = transferBatch(salt);
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/transfer-" + salt + ".json", "utf8"),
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
      verifyEdits(input, results[i]!);
      return [input, results[i]!] as const;
    }),
  );
  const i = salts.indexOf(salt);
  const sources = transferPanel();
  const ids = new Map<string, number>();
  const labels = sources.map((g) => {
    const read = (ticket: Ticket) => directory(ticket, index.get(ticket.input)!);
    const fields = [
      ...g.cards.flatMap(read),
      ...read(g.directories[0]!),
      ...read(g.directories[1]!).reverse(),
    ];
    const vocabulary = new Map<string, number>();
    const labels = fields.map(({ value }) => {
      if (!value) return "-";
      if (!ids.has(value)) ids.set(value, ids.size);
      vocabulary.set(value, ids.get(value)!);
      return ids.get(value)!.toString(36);
    });
    cards.push(
      [i, g.style, g.group, fields.map((f) => f.state).join(""), labels.join(".")].join(","),
    );
    return vocabulary;
  });
  const samples = [];
  for (const [j, g] of sources.entries()) {
    const neighbor = g.group === 31 ? j - 31 : j + 1;
    const vocabulary = new Map([...labels[j]!, ...labels[neighbor]!]);
    for (const [actor, row] of g.queries.entries()) {
      for (const { format, input, mark } of row) {
        const result = index.get(input)!;
        const covered = state(input, mark, result);
        const emit = (method: string, text: string, invalid = 0) => {
          const matches = search([text], vocabulary);
          queries.push([i, g.style, g.group, actor, method, covered, invalid, matches].join(","));
        };
        emit(format, result.output);
        if (format === "form") {
          const values = new URLSearchParams(result.output).getAll("operator");
          const valid = values.length === 1 && Boolean(values[0]);
          emit("parsed", valid ? values[0]! : "", Number(!valid));
        }
        if (!i && !g.group && !actor)
          samples.push({ style: g.style, format, input, output: result.output });
      }
    }
  }
  return { salt: salt + "/transfer", ...receipt, count: batch.length, samples };
};
if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const cards = ["salt,style,group,states,labels"];
  const queries = ["salt,style,group,actor,format,state,invalid,matches"];
  json(
    out,
    "transfer",
    salts.map((s) => score(dir, s, cards, queries)),
  );
  writeFileSync(out + "/transfer-cards.csv", cards.join("\n") + "\n", { flag: "wx" });
  writeFileSync(out + "/transfer-queries.csv", queries.join("\n") + "\n", { flag: "wx" });
}
