/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { names, chooseDecoy, type Message } from "./help-sample.ts";
import { digest } from "../climb/score.ts";
import { capture } from "./budget-capture.ts";

const source = JSON.parse(readFileSync("docs/research/help-observer/messages.json", "utf8")) as {
  dictionary: string;
  messages: Message[];
};
assert.equal(digest(names), source.dictionary);
const exclude = new Set(source.messages.flatMap((m) => [m.name, chooseDecoy(m)]));
const hash = (n: string) => digest(["owner-22", n]);
const sample = names
  .filter((n) => !exclude.has(n))
  .sort((a, b) => hash(a).localeCompare(hash(b)))
  .slice(0, 64);
const layouts = {
  ask: "Please ask @ about this.",
  direct: "@, can you reproduce this?",
  retry: "Can @ retry the upload?",
  reply: "I heard back from @ yesterday.",
  chat: "[09:14] @: trying again",
};
export const examples = () => {
  const rows = [];
  for (const [i, name] of sample.entries()) {
    const full = (i % 2 ? "Patrick " : "Lina ") + name;
    const field = 'full_name="' + full + '"';
    for (const [layout, template] of Object.entries(layouts))
      for (const first of [true, false])
        for (const linked of [true, false]) {
          const surname = linked ? name : sample[(i + 32) % 64]!;
          const line = template.replace("@", surname);
          const input = first ? field + "\n" + line : line + "\n" + field;
          const start = (first ? field.length + 1 : 0) + template.indexOf("@");
          const end = start + surname.length;
          const declaration = input.indexOf(full);
          assert.equal(input.slice(start, end), surname);
          assert(declaration >= 0);
          rows.push({
            id: [i, layout, first, linked].join("/"),
            input,
            layout,
            first,
            linked,
            full,
            start,
            end,
            declaration,
          });
        }
  }
  assert.equal(new Set(rows.map((r) => r.input)).size, 1280);
  return rows;
};
if (import.meta.main) {
  const file = process.argv[2];
  assert(file);
  const batch = await capture(examples());
  writeFileSync(file, JSON.stringify({ ...batch, hash: digest(batch.data) }), { flag: "wx" });
  console.log(batch.corpus, digest(batch.data));
}
