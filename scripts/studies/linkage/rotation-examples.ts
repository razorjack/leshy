import assert from "node:assert/strict";
import { json } from "../revision/tables.ts";
import { salts } from "./panel.ts";
import { surrounding } from "./search.ts";
import { transferCapture } from "./transfer-capture.ts";
import { transferPanel } from "./transfer.ts";

// Chosen after scoring. Global actor indices follow the original group order.
const selected = [
  { salt: 3, style: "full", actor: 547, candidate: 591, format: "json" },
  { salt: 1, style: "full", actor: 653, candidate: 994, format: "inspect" },
  { salt: 4, style: "last", actor: 45, candidate: 581, format: "table" },
  { salt: 0, style: "last", actor: 79, candidate: 79, format: "form" },
];
const [desktop, demo, out] = process.argv.slice(2);
assert(desktop && demo && out);
const examples = selected.map(({ salt, style, actor, candidate, format }) => {
  const panel = transferPanel().filter((g) => g.style === style);
  const card = (i: number) => panel[Math.floor(i / 32)]!.cards[i % 32]!.input;
  const query = panel[Math.floor(actor / 32)]!.queries[actor % 32]!.find(
    (q) => q.format === format,
  )!;
  const release = (root: string) => {
    const { index } = transferCapture(root, salts[salt]!);
    const result = index.get(query.input)!;
    const edits = result.replacements.map(({ type, sourceStart, sourceEnd, fake }) => ({
      type,
      source: query.input.slice(sourceStart, sourceEnd),
      fake,
    }));
    return {
      card: index.get(card(actor))!.output,
      other: index.get(card(candidate))!.output,
      output: result.output,
      context: surrounding(query.mark, result),
      edits,
    };
  };
  const next = transferCapture(desktop, salts[(salt + 1) % salts.length]!).index;
  return {
    salt,
    style,
    actor,
    candidate,
    format,
    card: card(actor),
    other: card(candidate),
    input: query.input,
    desktop: release(desktop),
    demo: release(demo),
    nextCard: next.get(card(actor))!.output,
  };
});
json(out, "rotation-examples", examples);
