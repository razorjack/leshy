import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { json, table } from "../revision/tables.ts";
import { last, requestKey, salts, type Ticket } from "./panel.ts";
import { bundles, load } from "./roster.ts";
import { view } from "./score.ts";
import { appears } from "./search.ts";

const normalize = (text: string) => text.normalize("NFC").toLowerCase();
const origin = (value: string, result: ScrubResult, ticket: Ticket) => {
  const mark = ticket.marks[0]!;
  assert(appears(normalize(result.output), value));
  const sources = new Set<string>();
  let cursor = 0;
  for (const edit of result.replacements) {
    if (appears(normalize(result.output.slice(cursor, edit.start)), value)) sources.add("literal");
    cursor = edit.end;
    if (!appears(normalize(edit.fake), value)) continue;
    let relation = "outside";
    if (edit.sourceStart === mark.start && edit.sourceEnd === mark.end) relation = "exact";
    else if (edit.sourceStart < mark.end && edit.sourceEnd > mark.start) relation = "overlap";
    sources.add([relation, edit.type].join("_"));
  }
  if (appears(normalize(result.output.slice(cursor)), value)) sources.add("literal");
  return [...sources].sort().join("+") || "boundary";
};
const [dir, out] = process.argv.slice(2);
assert(dir && out);
const data = table("roster", out);
const lines = ["salt,style,policy,layout,actor,candidate,context,origin"];
const examples = [];
const seen = new Set<string>();
for (const [i, salt] of salts.entries()) {
  const { index } = load(dir, "roster", salt);
  const items = bundles(salt);
  const batch = data.filter((r) => r.salt === String(i));
  for (const style of ["full", "last", "tail"]) {
    for (const policy of ["persistent", "incident"]) {
      const ids = batch.find((r) => r.style === style && r.policy === policy)!.displays!.split(".");
      const cards = items.find(
        (g) => g.style === (style === "tail" ? "full" : style) && g.policy === policy,
      )!;
      const candidates = new Map<string, number[]>();
      for (const [j, key] of ids.entries()) {
        if (key === "-") continue;
        if (!candidates.has(key)) candidates.set(key, []);
        candidates.get(key)!.push(j);
      }
      const form = style === "full" ? "full" : "last";
      for (const group of items.filter((g) => g.style === form && g.policy === "query")) {
        const query = batch.find((r) => r.id === group.id && r.style === form)!;
        const context = query.context!.split(".");
        for (const [actor, hits] of query.anywhere!.split(".").entries()) {
          if (!"1e".includes(query.states![actor]!)) continue;
          const ticket = group.tickets[actor]!;
          const result = index.get(requestKey(ticket, salt))!;
          for (const token of hits.split("+")) {
            for (const candidate of candidates.get(token) ?? []) {
              if (actor === candidate) continue;
              const card = cards.tickets[candidate]!;
              const known = index.get(requestKey(card, cards.key))!;
              const publicName = view(card, known).values[0]!;
              const value = style === "tail" ? last(publicName) : publicName;
              const source = origin(value, result, ticket);
              const retained = Number(context[actor]!.split("+").includes(token));
              lines.push(
                [i, style, policy, group.id, actor, candidate, retained, source].join(","),
              );
              const key = [style, policy, source].join("/");
              if (seen.has(key)) continue;
              seen.add(key);
              examples.push({
                key,
                salt: i,
                layout: group.id,
                actor,
                candidate,
                retained,
                card: known.output,
                input: ticket.input,
                output: result.output,
                edits: result.replacements.map((e) => [e.sourceStart, e.sourceEnd, e.type, e.fake]),
              });
            }
          }
        }
      }
    }
  }
}
json(out, "provenance", examples);
writeFileSync(out + "/provenance.csv", lines.join("\n") + "\n", { flag: "wx" });
