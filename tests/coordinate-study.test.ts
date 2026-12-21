import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";

const csv = (name: string) => {
  const [header, ...lines] = readFileSync("docs/research/" + name + ".csv", "utf8")
    .trim()
    .split("\n");
  const columns = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    expect(values).toHaveLength(columns.length);
    return Object.fromEntries(columns.map((c, i) => [c, values[i]!]));
  });
};

for (const [suite, original] of [
  ["sealed", "sealed-stages"],
  ["independent", "replication-history"],
] as const) {
  it(
    "reconciles " +
      suite +
      " transitions with the historical workers and the separate mask recount",
    () => {
      const archive = csv(original);
      const read = (table: string) => csv("coordinates/" + suite + "-" + table);
      const arms = read("arms"),
        roles = read("roles"),
        changes = read("changes"),
        paths = read("paths"),
        stages = read("stages"),
        checks = read("checks");
      for (const format of ["plain", "block", "target"]) {
        const previous = archive.find((r) => r.group === format)!;
        const updated = stages.find((r) => r.group === format)!;
        const arm = (name: string) => arms.find((r) => r.format === format && r.arm === name)!;
        const old = arm("original"),
          aligned = arm("aligned"),
          nym = arm("nym");
        const change = changes.find((r) => r.format === format && r.comparison === "coordinate")!;
        for (const [row, g] of [
          [previous, old],
          [updated, aligned],
        ] as const) {
          expect([row.gA, row.gF, row.nA, row.nF]).toEqual([
            g.adapterWhole,
            g.whole,
            nym.adapterWhole,
            nym.whole,
          ]);
          expect(Number(row.final) - Number(row.adapter)).toBe(
            Number(nym.lost) - Number(nym.gained) - Number(g.lost) + Number(g.gained),
          );
        }
        for (const r of [old, aligned, nym]) {
          expect(Number(r.whole) + Number(r.partial) + Number(r.covered)).toBe(
            Number(previous.marks),
          );
          expect(Number(r.whole) - Number(r.adapterWhole)).toBe(Number(r.lost) - Number(r.gained));
          const byRole = roles.filter(
            (v) => v.format === format && v.arm === r.arm && v.role !== "all",
          );
          expect(byRole).toHaveLength(2);
          for (const key of [
            "adapterWhole",
            "adapterPartial",
            "whole",
            "partial",
            "covered",
            "lost",
            "gained",
          ])
            expect(byRole.reduce((n, v) => n + Number(v[key]), 0)).toBe(Number(r[key]));
          const flow = paths.filter((v) => v.format === format && v.model === r.arm);
          for (const [state, direction] of [
            ["from", "gained"],
            ["to", "lost"],
          ] as const)
            expect(
              flow.filter((v) => v[state] === "whole").reduce((n, v) => n + Number(v.mentions), 0),
            ).toBe(Number(r[direction]));
        }
        for (const [metric, added, removed] of [
          ["whole", "newWhole", "clearedWhole"],
          ["alarms", "newAlarm", "clearedAlarm"],
          ["mixed", "newMixed", "clearedMixed"],
          ["covered", "clearedIncomplete", "newIncomplete"],
        ] as const)
          expect(Number(aligned[metric]) - Number(old[metric])).toBe(
            Number(change[added]) - Number(change[removed]),
          );
        expect(Number(aligned.lost)).toBe(Number(change.sameLoss) + Number(change.newLoss));
        if (format === "plain") {
          // One technical control in the older panel contains U+200C.
          const plain = checks.find((r) => r.format === format)!;
          expect([plain.skippedWindows, plain.changedAdapters, change.changed]).toEqual(
            suite === "sealed" ? ["0", "0", "0"] : ["4", "3", "2"],
          );
          expect([change.lost, change.gained]).toEqual(["0", "0"]);
        }
      }
    },
  );
}
