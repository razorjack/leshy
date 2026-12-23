/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

export const table = (name: string, dir = "docs/research/transfer") => {
  const [header, ...lines] = readFileSync(dir + "/" + name + ".csv", "utf8")
    .trimEnd()
    .split("\n");
  const keys = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    assert.equal(values.length, keys.length);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
  });
};
export const json = (out: string, name: string, value: unknown, compact = false) =>
  writeFileSync(out + "/" + name + ".json", JSON.stringify(value, null, compact ? 0 : 2) + "\n", {
    flag: "wx",
  });
