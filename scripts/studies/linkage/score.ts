import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { mask } from "../transfer/incidents.ts";
import { json } from "../revision/tables.ts";
import { fixed } from "./gold.ts";
import { observe, readSlots } from "./reader.ts";
import {
  families,
  namespace,
  panel,
  policies,
  requests,
  requestKey,
  salts,
  shipping,
  trials,
  type Policy,
  type Ticket,
  type Trial,
} from "./panel.ts";

export const view = (ticket: Ticket, result: ScrubResult) => {
  verifyEdits(ticket.input, result);
  const values = readSlots(ticket.templates, result.output);
  const coverage = ticket.marks
    .map((mark) => {
      const bits = mask(ticket.input, mark, result);
      assert(bits.length);
      if (!bits.includes("1")) return "0";
      return bits.includes("0") ? "p" : "1";
    })
    .join("");
  const literal = ticket.marks
    .map((mark, i) => Number(values[i] === mark.text.normalize("NFC").toLowerCase()))
    .join("");
  const lost = values.map((v) => Number(!v)).join("");
  return { values, coverage, literal, lost, output: result.output };
};

type View = ReturnType<typeof view>;
type Lookup = (ticket: Ticket) => Promise<View>;
const classify = (choice: number, answer: number) =>
  choice < 0 ? "-" : choice === answer ? "c" : "w";
export const evaluate = async (row: Trial, lookup: Lookup) => {
  const { a, decoy, b, c } = row;
  const [roster, other, actions, reply] = await Promise.all([a, decoy, b, c].map(lookup));
  assert(roster && other && actions && reply);
  const short = row.format === "shared" || row.format === "surname";
  const run = (anchor: View) =>
    observe({ anchor: anchor.values[0]!, actions: actions.values, reply: reply.values[0]! }, short);
  const { link, within, across, bridge } = run(roster);
  const group = [roster, other, actions, reply];
  const bits = (key: "coverage" | "literal" | "lost") => group.map((v) => v[key]).join("");
  return {
    coverage: bits("coverage"),
    literal: bits("literal"),
    lost: bits("lost"),
    match: Number(link),
    decoy: Number(run(other).link),
    within: classify(within, row.fail),
    across: classify(across, row.reply),
    bridge: Number(bridge),
    outputs: group.map((v) => v.output),
  };
};

const goldLookup = (policy: Policy, salt: string): Lookup => {
  const cache = new Map<string, Promise<View>>();
  return (ticket) => {
    const key = JSON.stringify(ticket);
    let value = cache.get(key);
    if (!value) {
      value = fixed(ticket, policy, salt).then((result) => view(ticket, result));
      cache.set(key, value);
    }
    return value;
  };
};
interface Batch {
  version: string;
  inputs: string;
  outputs: string;
  environment: { isolated: boolean; cores: number; agent: string };
  results: ScrubResult[];
}
const load = (dir: string, family: string, salt: string) => {
  const batch: Batch = JSON.parse(readFileSync(dir + "/" + family + "-" + salt + ".json", "utf8"));
  const { results, ...receipt } = batch;
  const inputs = requests(panel(family), salt);
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(inputs));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(inputs.length, results.length);
  const index = new Map(
    inputs.map((r, i) => [JSON.stringify([r.overrides.salt, r.input]), results[i]!]),
  );
  const lookup =
    (policy: Policy): Lookup =>
    async (ticket) => {
      const key = requestKey(ticket, namespace(salt, policy, ticket.role));
      const result = index.get(key);
      assert(result);
      return view(ticket, result);
    };
  return { lookup, receipt: { family, salt, count: inputs.length, ...receipt } };
};

const score = async (dir: string, out: string, groups: string[], workerOnly = false) => {
  const lines = [
    "layout,format,salt,source,policy,coverage,literal,lost,match,decoy,within,across,bridge",
  ];
  const receipts = [],
    examples = [];
  for (const family of groups) {
    const layouts = panel(family);
    for (const [index, salt] of salts.entries()) {
      const batch = load(dir, family, salt);
      receipts.push(batch.receipt);
      for (const source of workerOnly ? ["worker"] : ["gold", "worker"]) {
        const arms = source === "gold" ? policies : shipping;
        for (const policy of arms) {
          const lookup = source === "gold" ? goldLookup(policy, salt) : batch.lookup(policy);
          for (const layout of layouts) {
            const rows = trials(layout);
            for (let i = 0; i < rows.length; i += 8) {
              const subset = rows.slice(i, i + 8);
              const results = await Promise.all(subset.map((row) => evaluate(row, lookup)));
              const columns = (
                [
                  "coverage",
                  "literal",
                  "lost",
                  "match",
                  "decoy",
                  "within",
                  "across",
                  "bridge",
                ] as const
              ).map((key) => results.map((r) => r[key]).join(""));
              lines.push(
                [layout.id, subset[0]!.format, index, source, policy, ...columns].join(","),
              );
              if (!index && layout === layouts[0] && subset[0]!.format === "full") {
                examples.push({ id: layout.id, source, policy, ...results[0] });
              }
            }
          }
        }
      }
      console.log(family, index);
    }
  }
  writeFileSync(out + "/trials.csv", lines.join("\n") + "\n", { flag: "wx" });
  json(out, "worker", receipts);
  json(out, "examples", examples);
};
if (import.meta.main) {
  const [dir, out, mode] = process.argv.slice(2);
  assert(dir && out);
  await score(dir, out, mode === "dev" ? ["dev"] : families, mode === "worker");
}
