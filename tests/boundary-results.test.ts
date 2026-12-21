import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";

const csv = (name: string) => {
  const [header, ...lines] = readFileSync("docs/research/" + name + ".csv", "utf8")
    .trim()
    .split("\n");
  const columns = header!.split(",");
  return lines.map((line) => {
    const cells = line.split(",");
    if (cells.length !== columns.length) throw Error("Malformed row in " + name);
    return Object.fromEntries(columns.map((c, i) => [c, cells[i]!]));
  });
};
const files = [
  "dev",
  "broad",
  "independent",
  "sealed",
  "challenge",
  "caption",
  "pair",
  "palette",
  "tails",
  "locations",
];
const rows = files.flatMap((f) => csv("boundaries/" + f));
const find = (suite: string, arm: string, group = "all") => {
  const matches = rows.filter((r) => r.suite === suite && r.arm === arm && r.group === group);
  if (matches.length !== 1) throw Error("Expected one row for " + [suite, arm, group].join("/"));
  return matches[0]!;
};
it("reconciles paired results with the original on each suite and rendering", () => {
  let count = 0;
  for (const r of rows) {
    const n = (key: string) => Number(r[key]);
    const original = find(r.suite!, "original", r.group);
    if (r.group === "all" && r.arm === "original") count += n("docs");
    for (const [col, plus, minus] of [
      ["whole", "newWhole", "clearedWhole"],
      ["unsafe", "newUnsafe", "clearedUnsafe"],
      ["alarms", "newAlarm", "clearedAlarm"],
      ["mixed", "newMixed", "clearedMixed"],
      ["excess", "damaged", "restored"],
    ] as const)
      expect(n(col)).toBe(Number(original[col]) + n(plus) - n(minus));
    expect(n("damaged")).toBe(n("positiveDamage") + n("controlDamage"));
    expect(n("newInvalid") + n("styles")).toBe(0);
    expect(n("alignedLossCovered") + n("alignedLossPartial")).toBeLessThanOrEqual(
      Number(find(r.suite!, "aligned", r.group).newWhole),
    );
  }
  expect(count).toBe(29376);
});
for (const suite of ["independent", "sealed"]) {
  it("matches the coordinate study on " + suite + " and accounts for every new whole miss", () => {
    for (const prev of csv("coordinates/" + suite + "-arms")) {
      if (prev.arm !== "original" && prev.arm !== "aligned") continue;
      const r = find(suite, prev.arm, prev.format);
      for (const col of ["marks", "whole", "partial", "unsafe", "clean", "alarms", "excess"])
        expect(r[col]).toBe(prev[col]);
      expect(r.desktop).toBe(prev.desktopWhole);
    }
    for (const arm of rows.filter((r) => r.group === "all" && r.suite === suite)) {
      const parts = ["plain", "block", "target"].map((g) => find(suite, arm.arm!, g));
      for (const k of Object.keys(arm).slice(3))
        expect(parts.reduce((sum, r) => sum + Number(r[k]), 0)).toBe(Number(arm[k]));
    }
    const aligned = find(suite, "aligned"),
      rescue = find(suite, "rescue");
    expect(Number(aligned.newWhole)).toBe(suite === "sealed" ? 3 : 11);
    expect(rescue.alignedLossCovered).toBe(aligned.newWhole);
    expect(rescue.alignedLossPartial).toBe("0");
    expect(rescue.newAlarm).toBe("0");
    expect(Number(rescue.damagedControls)).toBeGreaterThan(0);
  });
}
it("keeps the clean-alarm and coverage counterexamples visible", () => {
  for (const r of rows.filter((r) => r.arm === "rescue" || r.arm === "known")) {
    for (const k of ["lost", "newWhole", "newDesktopWhole", "newUnsafe", "newAlarm", "churn"])
      expect(r[k]).toBe("0");
    if (r.arm === "known") expect(r.damaged).toBe("0");
  }
  for (const [suite, arm, cleared, lost] of [
    ["incidents", "precision", 138, 0],
    ["challenge", "precision", 35, 15],
    ["captions", "context", 14, 9],
    ["pairs", "twoCues", 10, 6],
    ["palette", "command", 1, 2],
    ["shift-short", "guarded", 38, 0],
    ["locations", "guarded", 16, 1],
  ] as const) {
    const row = find(suite, arm);
    expect([Number(row.clearedAlarm), Number(row.newWhole)]).toEqual([cleared, lost]);
  }
});

it("reconciles all threshold runs and distinguishes no change from a safe improvement", () => {
  const all = rows.filter((r) => r.group === "all");
  for (const [threshold, cleared, misses] of [
    ["0.25", 1005, 241],
    ["0.4", 582, 102],
    ["0.5", 358, 72],
    ["0.6", 184, 29],
    ["0.7", 94, 16],
    ["0.8", 4, 1],
    ["0.9", 0, 0],
  ] as const) {
    const group = all.filter((r) => r.arm === "technical-" + threshold);
    expect(new Set(group.map((r) => r.suite)).size).toBe(17);
    const sum = (k: string) => group.reduce((n, r) => n + Number(r[k]), 0);
    expect([sum("clearedAlarm"), sum("newWhole")]).toEqual([cleared, misses]);
    if (threshold === "0.9") expect(sum("changed")).toBe(0);
  }
  for (const arm of new Set(all.map((r) => r.arm))) {
    const group = all.filter((r) => r.arm === arm);
    if (group.length === 17 && group.some((r) => Number(r.clearedAlarm) > 0))
      expect(group.some((r) => Number(r.lost) > 0)).toBe(true);
  }
});
