import assert from "node:assert/strict";
import { Console } from "node:console";
import { Writable } from "node:stream";
import { inspect } from "node:util";
import { digest } from "../../climb/score.ts";
import { names } from "../help-sample.ts";
import { lists } from "./collision.ts";
import { last, record } from "./panel.ts";

const ordered = (words: string[], prefix: string) =>
  words
    .map((word) => ({ word, key: digest([prefix, word]) }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(0, 1024)
    .map((row) => row.word);
const createTable = (row: Record<string, string>) => {
  let output = "";
  const stdout = new Writable({
    write(chunk: Buffer, _encoding, done) {
      output += chunk.toString();
      done();
    },
  });
  const printer = new Console({ stdout, colorMode: false });
  printer.table([row]);
  return output;
};
export const formats = (operator: string) => {
  const row = { operator, task: "retry" };
  const encoded = new URLSearchParams(row).toString();
  const inputs = {
    json: JSON.stringify(row),
    inspect: inspect(row, { breakLength: Infinity, colors: false }),
    table: createTable(row),
    error: new Error("Retry failed for " + operator).toString(),
    form: encoded,
  };
  return Object.entries(inputs).map(([format, input]) => {
    const token = format === "form" ? operator.replace(" ", "+") : operator;
    const start = input.indexOf(token);
    assert(start >= 0 && input.lastIndexOf(token) === start);
    return { format, input, mark: { start, end: start + token.length } };
  });
};
const makePanel = () => {
  const { full, english } = lists();
  const prior = new Set(full.map(last));
  assert.equal(names.length, 1095);
  assert(!names.some((n) => prior.has(n)));
  const given = ordered(english, "given");
  const people = ordered(names, "transfer").map((n, i) => given[i] + " " + n);
  return ["full", "last"].flatMap((style) =>
    Array.from({ length: 32 }, (_, group) => {
      const short = style === "last";
      const template = short ? 'last_name="@@"' : 'full_name="@@"';
      const slots = people
        .slice(group * 32, group * 32 + 32)
        .map((full) => ({ template, full, short }));
      const cards = slots.map((slot) => record("A", [slot]));
      const directories = [record("A", slots), record("A", [...slots].reverse())];
      const queries = cards.map((t) => formats(t.marks[0]!.text));
      return { style, group, cards, directories, queries };
    }),
  );
};
let panel: ReturnType<typeof makePanel> | undefined;
export const transferPanel = () => (panel ??= makePanel());
export const transferBatch = (salt: string) => {
  const rows = transferPanel().flatMap((g) => [...g.cards, ...g.directories, ...g.queries.flat()]);
  assert.equal(new Set(rows.map((t) => t.input)).size, rows.length);
  return rows.map(({ input }) => ({
    input,
    overrides: { salt: salt + "/transfer" },
    forget: true,
  }));
};
