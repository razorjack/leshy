/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";

interface Layout {
  id: string;
  person: string;
  control: string;
}
const style = (value: string) => "\x1b[36m" + value + "\x1b[0m";
export const formats = ["plain", "block", "edit", "prefix", "target", "inside"];
export const separatorCases = (author: string): Case[] => {
  assert(["infra", "product"].includes(author));
  const { names, frames } = JSON.parse(
    readFileSync(new URL("./separator-" + author + ".json", import.meta.url), "utf8"),
  ) as { names: string[]; frames: Layout[] };
  assert.equal(names.length, 16);
  assert.equal(frames.length, 24);
  assert.equal(new Set(frames.map((f) => f.id)).size, frames.length);
  const rows: Case[] = [];
  for (const layout of frames)
    for (const [i, name] of names.entries()) {
      assert(/^\S+ \S+$/u.test(name));
      const [first, last] = name.split(" ");
      const values = {
        person: name,
        control: name,
        inverted: last + ", " + first,
        alias: first + " | " + last,
      };
      for (const [role, value] of Object.entries(values)) {
        const template = role === "control" ? layout.control : layout.person;
        const halves = template.split("~");
        assert.equal(halves.length, 2);
        assert(!template.includes("\x1b"));
        const plain = template.replace("~", value);
        const inside = value.replace(/^\S+/u, style);
        const block = style(plain);
        const bodies = [
          plain,
          block,
          block + "\nretry=1",
          style("TRACE") + " " + plain,
          template.replace("~", style(value)),
          template.replace("~", inside),
        ];
        for (const [n, input] of bodies.entries()) {
          const format = formats[n]!;
          const body = format === "inside" ? inside : value;
          const index = input.indexOf(body);
          assert(index >= 0 && input.lastIndexOf(body) === index);
          const start = index + (format === "inside" ? 5 : 0);
          const gold =
            role === "control" ? [] : [{ start, end: index + body.length, type: "person" }];
          rows.push({ input, format, gold, id: [layout.id, i, role, format].join("/") });
        }
      }
    }
  assert.equal(rows.length, 9216);
  assert.equal(new Set(rows.map((r) => r.input)).size, rows.length);
  return rows;
};
