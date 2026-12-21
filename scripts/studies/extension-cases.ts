/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";

interface Frame {
  id: string;
  positive: string;
  control: string;
}
const paint = (s: string) => "\x1b[36m" + s + "\x1b[0m";
const inside = (name: string) => name.replace(/^\S+(?= )|^./u, paint);
const words = (s: string) => Array.from(new WordSplitter().split(s)).length;
const pad = (n: number) => Array.from({ length: n }, (_, i) => "task" + i).join(" ") + "\n";
const render = (pattern: string, name: string, format: string) => {
  const plain = pattern.replaceAll("~", name);
  if (format === "plain") return plain;
  if (format === "block") return paint(plain);
  if (format === "edit") return paint(plain) + "\nretry=1";
  if (format === "prefix") return paint("DEBUG") + " " + plain;
  if (format === "target") return pattern.replaceAll("~", paint(name));
  if (format === "inside") return pattern.replaceAll("~", inside(name));
  assert.equal(format, "window");
  const before = pattern.split("~")[0]!;
  const count = 225 - words("\x1b[36m" + before);
  assert(count > 0);
  return pad(count) + paint(plain) + "\n" + pad(45);
};

export const extensionCases = (author: string): Case[] => {
  assert(["incidents", "clients"].includes(author));
  const { names, frames } = JSON.parse(
    readFileSync(new URL("./extension-" + author + ".json", import.meta.url), "utf8"),
  ) as { names: string[]; frames: Frame[] };
  assert.equal(names.length, 20);
  assert.equal(new Set(names).size, 20);
  assert.equal(frames.length, 24);
  assert.equal(new Set(frames.map((f) => f.id)).size, 24);
  assert.equal(frames.filter((f) => f.positive.split("~").length === 3).length, 8);
  const rows: Case[] = [];
  for (const frame of frames) {
    const count = frame.positive.split("~").length - 1;
    assert(count === 1 || count === 2);
    assert.equal(frame.control.split("~").length, count + 1);
    for (const [i, name] of names.entries()) {
      assert(name.trim() === name && Array.from(name).length > 1);
      for (const side of ["positive", "control"] as const) {
        const formats = ["plain", "block", "edit", "prefix", "target", "inside"];
        if (i < 4) formats.push("window");
        for (const format of formats) {
          const input = render(frame[side], name, format);
          const needle = format === "inside" ? inside(name) : name;
          const gold: Case["gold"] = [];
          let from = 0;
          for (let j = 0; j < count; j++) {
            const index = input.indexOf(needle, from);
            assert(index >= 0);
            from = index + needle.length;
            const start = index + (format === "inside" ? 5 : 0);
            if (side === "positive") gold.push({ start, end: from, type: "person" });
          }
          assert.equal(input.indexOf(needle, from), -1);
          rows.push({ input, format, gold, id: [frame.id, i, side, format].join("/") });
        }
      }
    }
  }
  assert.equal(rows.length, 5952);
  assert.equal(new Set(rows.map((r) => r.input)).size, rows.length);
  return rows;
};
