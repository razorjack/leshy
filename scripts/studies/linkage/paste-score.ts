import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { json } from "../revision/tables.ts";
import { mask } from "../transfer/incidents.ts";
import { families, last, panel, requests, salts, type Ticket } from "./panel.ts";
import { pasteBatch, presentations, type Paste } from "./paste.ts";
import { choose, equal, readSlots } from "./reader.ts";

const batch = (dir: string, family: string, salt: string, paste: boolean) => {
  const path = dir + "/" + (paste ? "paste-" : "") + family + "-" + salt + ".json";
  const { results, ...receipt } = JSON.parse(readFileSync(path, "utf8")) as {
    results: ScrubResult[];
    inputs: string;
    outputs: string;
    version: string;
  };
  const rows = paste ? pasteBatch(family, salt) : requests(panel(family), salt);
  assert.equal(receipt.inputs, digest(rows));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(rows.length, results.length);
  const index = new Map<string, ScrubResult>();
  for (const [i, row] of rows.entries()) {
    if (row.overrides.salt !== salt) continue;
    const result = results[i]!;
    verifyEdits(row.input, result);
    index.set(row.input, result);
  }
  return { index, receipt: { ...receipt, family, salt, count: rows.length } };
};
const lookup = (index: Map<string, ScrubResult>, ticket: Ticket) => {
  const result = index.get(ticket.input);
  assert(result);
  const fields = readSlots(ticket.templates, result.output);
  return ticket.marks.map((mark, i) => ({
    text: fields[i]!,
    bits: mask(ticket.input, mark, result),
  }));
};
type Fields = ReturnType<typeof lookup>;
const local = (email: string) => {
  const pos = email.lastIndexOf("@");
  return pos > 0 && pos < email.length - 1 ? email.slice(0, pos) : "";
};
const classify = (prediction: number, owner: number) =>
  prediction < 0 ? "-" : prediction === owner ? "c" : "w";
export const scoreFields = (row: Paste, fields: Fields) => {
  const [a, b, f, c] = fields.map((field) => field.text);
  assert(a !== undefined && b !== undefined && f !== undefined && c !== undefined);
  const first = (text: string) => text.split(/\s+/)[0]!;
  const dotted = (text: string) => text.replace(/\s+/g, ".");
  const verbatim = (text: string) => text;
  const query = (follow: boolean) => {
    if (row.style === "first") return first;
    if (row.style === "email" || (follow && row.style === "fullEmail")) return dotted;
    if (row.style === "surname" || row.style === "shared" || (follow && row.style === "fullLast"))
      return last;
    return verbatim;
  };
  const failed = row.style === "email" ? local(f) : f;
  const reply = row.style === "email" || row.style === "fullEmail" ? local(c) : c;
  const failKey = query(false),
    replyKey = query(true);
  const within = classify(choose(failKey(a), failKey(b), failed), row.fail);
  const across = classify(choose(replyKey(a), replyKey(b), reply), row.reply);
  const other = row.style === "fullLast" || row.style === "fullEmail" ? replyKey(f) : failed;
  const bridge = Number(equal(other, reply));
  const readable = Number(Boolean(a && b && failed && reply));
  return { within, across, bridge, readable };
};

const compare = (base: Fields, fields: Fields) => {
  let lost = 0,
    gained = 0,
    wholeLost = 0,
    wholeGained = 0;
  for (const [i, { bits }] of fields.entries()) {
    const before = base[i]!.bits;
    assert.equal(bits.length, before.length);
    assert(bits.length);
    for (let j = 0; j < bits.length; j++) {
      lost += Number(before[j] === "1" && bits[j] === "0");
      gained += Number(before[j] === "0" && bits[j] === "1");
    }
    wholeLost += Number(before.includes("1") && !bits.includes("1"));
    wholeGained += Number(!before.includes("1") && bits.includes("1"));
  }
  return { lost, gained, wholeLost, wholeGained };
};

export const pasteResult = (row: Paste, index: Map<string, ScrubResult>) => {
  const split = [...lookup(index, row.b), ...lookup(index, row.c)];
  const joint = lookup(index, row.joint);
  const reversed = lookup(index, row.reverse);
  const reverse = [...reversed.slice(1), reversed[0]!];
  const all = [split, joint, reverse];
  const coverage = all
    .map((fields) =>
      fields
        .map(({ bits }) => {
          if (!bits.includes("1")) return "0";
          return bits.includes("0") ? "p" : "1";
        })
        .join(""),
    )
    .join("");
  const answers = all.map((fields) => scoreFields(row, fields));
  return {
    coverage,
    within: answers.map((a) => a.within).join(""),
    across: answers.map((a) => a.across).join(""),
    bridge: answers.map((a) => a.bridge).join(""),
    readable: answers.map((a) => a.readable).join(""),
    ...compare(split, joint),
    ...Object.fromEntries(
      Object.entries(compare(split, reverse)).map(([k, v]) => ["reverse_" + k, v]),
    ),
  };
};

if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const receipts = [],
    lines = [];
  for (const [i, salt] of salts.entries())
    for (const family of families) {
      const { index, receipt } = batch(dir, family, salt, true);
      const previous = batch(dir, family, salt, false);
      const changed = [];
      let checked = 0;
      for (const [input, result] of previous.index) {
        if (!index.has(input)) continue;
        checked++;
        if (digest(result) !== digest(index.get(input))) changed.push(digest(input));
      }
      receipts.push({ ...receipt, checked, changed });
      for (const row of panel(family).flatMap(presentations)) {
        const answer = pasteResult(row, index);
        if (!lines.length)
          lines.push(
            ["id", "style", "salt", "order", "fail", "reply", ...Object.keys(answer)].join(","),
          );
        lines.push(
          [row.id, row.style, i, row.order, row.fail, row.reply, ...Object.values(answer)].join(
            ",",
          ),
        );
      }
    }
  json(out, "paste-worker", receipts);
  writeFileSync(out + "/paste.csv", lines.join("\n") + "\n", { flag: "wx" });
}
