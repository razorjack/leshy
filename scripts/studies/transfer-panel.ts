/// <reference types="node" />
import { readFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";

export interface Incident {
  id: string;
  family: string;
  positive: string;
  clean: string;
}

const expected = "fb85306e69b033417c12095d0dc5c63a2bc2711691e38f9128b3ab0013566c0e";
const positions = [
  ["alone", 0],
  ["early", 4],
  ["late", 23],
] as const;
const formats = ["plain", "block", "target"] as const;
const open = "\x1b[1;35m",
  close = "\x1b[0m";

const filler = (index: number) =>
  Array.from({ length: 27 }, (_, i) => {
    const phase = ["start", "read", "write", "yield", "sync", "finish", "idle"][(i + index) % 7];
    const component = ["stream", "parser", "buffer", "timer", "queue"][(i + index * 2) % 5];
    return (
      "trace " +
      component +
      "." +
      phase +
      " chunk=" +
      (i + 1) +
      " delta=" +
      (2 * i + index + 1) +
      "ms"
    );
  });

const render = (source: string, style: (typeof formats)[number], positive: boolean) => {
  const pattern = /\{\{(person|org|tech)\|([^{}\r\n|]+)\}\}/gu;
  let input = style === "block" ? open : "";
  let cursor = 0;
  const gold: Case["gold"] = [];
  for (const match of source.matchAll(pattern)) {
    const type = match[1]!,
      value = match[2]!;
    if ((type === "tech") === positive || !value.trim()) throw Error("Unexpected annotated role");
    input += source.slice(cursor, match.index);
    if (style === "target") input += open;
    const start = input.length;
    input += value;
    if (positive) gold.push({ start, end: input.length, type });
    if (style === "target") input += close;
    cursor = match.index + match[0].length;
  }
  input += source.slice(cursor);
  if (style === "block") input += close;
  if (!cursor || input.includes("{{") || source.includes("\x1b"))
    throw Error("Invalid annotations");
  return { input, gold };
};

export const renderPanel = (items: Incident[]) => {
  const rows: Case[] = [];
  for (const [index, item] of items.entries()) {
    if (!/^[a-z0-9-]+$/.test(item.id) || !/^[a-z]+$/.test(item.family))
      throw Error("Invalid incident metadata");
    for (const [position, line] of positions) {
      const lines = line ? filler(index) : [];
      const prefix = line ? lines.slice(0, line).join("\n") + "\n" : "";
      const suffix = line ? "\n" + lines.slice(line).join("\n") : "";
      for (const role of ["positive", "clean"] as const) {
        for (const format of formats) {
          const record = render(item[role], format, role === "positive");
          const input = prefix + record.input + suffix;
          const gold = record.gold.map(({ start, end, type }) => ({
            start: prefix.length + start,
            end: prefix.length + end,
            type,
          }));
          rows.push({
            id: [item.family, item.id, position, role, format].join("/"),
            input,
            format,
            gold,
          });
        }
      }
    }
  }
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw Error("Duplicate incident");
  return rows;
};

export const transferPanel = () => {
  const items: Incident[] = JSON.parse(
    readFileSync(new URL("./independent-dec20.json", import.meta.url), "utf8"),
  );
  if (digest(items) !== expected) throw Error("Transfer data changed");
  return renderPanel(items);
};
