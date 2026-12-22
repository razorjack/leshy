import { readFileSync } from "node:fs";
import { it, expect } from "vite-plus/test";

const records = (file: string) => {
  const [header, ...lines] = readFileSync("docs/research/" + file + ".csv", "utf8")
    .trim()
    .split("\n");
  const names = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (values.length !== names.length) throw Error("Invalid columns in " + file);
    return Object.fromEntries(names.map((name, i) => [name, values[i]!]));
  });
};
type Row = ReturnType<typeof records>[number];
const sum = (rows: Row[], key: string) => rows.reduce((s, r) => s + Number(r[key]), 0);

it("reconciles command swaps with per-role totals and verifies both original settings", () => {
  const roles = records("style-order/roles");
  const order = records("style-order/order");
  const dev = records("budgets/curve");
  const app = records("budgets/application");
  expect(order).toHaveLength(40);
  for (const r of order) {
    const subset = roles.filter((v) =>
      ["panel", "left", "track", "policy"].every((key) => v[key] === r[key]),
    );
    for (const k of [
      "mentions",
      "wholeA",
      "wholeB",
      "fullA",
      "fullB",
      "changed",
      "lost",
      "gained",
      "heldA",
      "heldB",
    ])
      expect(sum(subset, k)).toBe(+r[k]!);
    expect(+r.wholeB! - +r.wholeA!).toBe(+r.newWhole! - +r.recovered!);
    expect(+r.alarmsB! - +r.alarmsA!).toBe(+r.newAlarm! - +r.cleared!);
    if (r.panel === "dev" && r.right === "36" && r.policy === "default") {
      const prev = dev.find(
        (p) => p.track === r.track && p.floor === "0" && p.format === "target",
      )!;
      expect([r.alarmsB, r.wholeB, r.fullB]).toEqual([prev.alarms, prev.whole, prev.covered]);
    }
    if (r.panel === "public" && r.left === "1;35") {
      const prev = app.find(
        (p) => p.track === r.track && p.policy === r.policy && p.view === "target",
      )!;
      expect([r.alarmsA, r.wholeA, r.fullA]).toEqual([prev.alarms, prev.whole, prev.full]);
    }
  }
});

it("checks per-mention technical and sensitive swaps against the global swaps", () => {
  const crossed = records("style-order/crossed");
  expect(crossed).toHaveLength(556);
  for (const r of records("style-order/order").filter(
    (x) => x.panel === "public" && x.left === "1;35",
  )) {
    const rows = crossed.filter((v) => v.track === r.track && v.policy === r.policy);
    expect(rows).toHaveLength(139);
    expect(rows.filter((v) => v.base !== v.both)).toHaveLength(+r.changed!);
    expect(rows.every((v) => v.base === v.technicalHeldA && v.technical === v.technicalHeldB)).toBe(
      true,
    );
  }
  const blocks = records("style-order/blocks");
  expect(blocks).toHaveLength(20);
  for (const b of blocks.filter((r) => r.policy === "default")) {
    expect(+b.changed!).toBe(0);
    expect(+b.equalShapes!).toBe(96);
  }
});

it("reconstructs the primary observer counts from the crossed assignments", () => {
  const swaps = records("help-observer/swap");
  const messages = records("help-observer/message");
  for (const r of messages.filter((r) => r.salt === "default")) {
    const trials = swaps.filter(
      (v) => v.mode === r.mode && v.backend === r.backend && v.index === r.index,
    );
    expect(sum(trials, "n")).toBe(+r.match!);
    expect(
      sum(
        trials.filter((t) => t.mm === "1"),
        "n",
      ),
    ).toBe(+r.correct!);
    expect(
      sum(
        trials.filter((t) => t.dd === "1"),
        "n",
      ),
    ).toBe(+r.wrong!);
    expect(+r.correct! + +r.wrong! + +r.abstain!).toBe(+r.n!);
    expect(+r.choiceCorrect!).toBe(+r.correct! + +r.match! - +r.wrong!);
  }
});

it("reconciles the explicit reference owner with both models' paired masks", () => {
  const owners = records("help-observer/owners");
  const pairs = records("help-observer/paired");
  const stages = records("help-observer/stages");
  for (const role of ["linked", "distinct"])
    for (const track of ["nym", "original"]) {
      const rows = owners.filter((r) => r.role === role && r.track === track);
      const label = track === "original" ? "gliner" : "nym";
      const p = pairs.filter((r) => r.role === role);
      const s = stages.filter((r) => r.role === role && r.track === track);
      expect(sum(rows, "documents")).toBe(640);
      expect(sum(rows, "declared")).toBe(640);
      expect(sum(p, "n")).toBe(640);
      expect(sum(s, "n")).toBe(640);
      expect(
        sum(
          p.filter((r) => r[label + "Link"] === "1"),
          "n",
        ),
      ).toBe(sum(rows, "owner"));
      for (const [code, key] of [
        ["W", "missing"],
        ["C", "bothFull"],
      ] as const) {
        expect(
          sum(
            s.filter((r) => r.final === code),
            "n",
          ),
        ).toBe(sum(rows, key));
        expect(
          sum(
            p.filter((r) => r[label] === code),
            "n",
          ),
        ).toBe(sum(rows, key));
      }
    }
});
