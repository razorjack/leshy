import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";

const records = (file: string) => {
  const [header, ...lines] = readFileSync("docs/research/runtime-flow/" + file + ".csv", "utf8")
    .trim()
    .split("\n");
  const names = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    expect(values).toHaveLength(names.length);
    return Object.fromEntries(names.map((name, i) => [name, values[i]!]));
  });
};

it("accounts for every document with a changed export and every changed mention", () => {
  const outputs = records("outputs");
  const labels = records("labels");
  const rows = records("summary");
  expect(new Set(rows.map((r) => r.model)).size).toBe(10);
  for (const r of rows) {
    const sum = (...keys: string[]) => keys.reduce((s, k) => s + Number(r[k]), 0);
    expect(sum("both", "adapterOnly", "finalOnly", "neither")).toBe(729);
    expect(sum("CC", "CP", "CW", "PC", "PP", "PW", "WC", "WP", "WW")).toBe(729);
    expect(sum("both", "finalOnly")).toBe(sum("CP", "CW", "PC", "PW", "WC", "WP", "partialShift"));
    const documents = outputs.filter((t) => t.id === r.model);
    expect(documents).toHaveLength(+r.text!);
    expect(new Set(documents.map((t) => t.i)).size).toBe(+r.text!);
    expect(labels.filter((t) => t.id === r.model)).toHaveLength(+r.finalOnly!);
    expect(+r.text!).toBe(+r.final!);
    expect(+r.changedControlText!).toBeGreaterThanOrEqual(sum("newAlarms", "clearedAlarms"));
  }
});

it("locates the repeat and score interventions in the two-way swaps", () => {
  const labels = records("labels");
  const repeat = records("repeat");
  const activated = labels.filter((l) => l.localNW === "W" && l.localWN === "N");
  expect(activated).toHaveLength(4);
  for (const l of activated) {
    const t = repeat.find((t) => t.id === l.id && t.i === l.i && t.j === l.j)!;
    expect(t.native).not.toBe(t.wasm);
    expect(t.nativeBlocked).toBe(t.wasmBlocked);
  }
  const threshold = records("threshold");
  const flips = records("outputs").filter((r) => r.nw === "W" && r.wn === "N");
  expect(flips).toHaveLength(4);
  for (const t of flips) {
    const probe = threshold.find((p) => p.id === t.id && p.i === t.i)!;
    expect(+probe.native! >= +probe.floor!).not.toBe(+probe.wasm! >= +probe.floor!);
    expect([probe.below, probe.at]).toEqual(["0", "1"]);
  }
});
