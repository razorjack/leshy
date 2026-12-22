import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";

const records = (file: string) => {
  const [header, ...lines] = readFileSync("docs/research/" + file + ".csv", "utf8")
    .trim()
    .split("\n");
  const names = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    expect(values).toHaveLength(names.length);
    return Object.fromEntries(names.map((name, i) => [name, values[i]!]));
  });
};
type Row = ReturnType<typeof records>[number];
const sum = (rows: Row[], key: string) => rows.reduce((s, r) => s + Number(r[key]), 0);
for (const [suite, backend] of [
  ["collisions", "wasm"],
  ["demo", "demo-wasm"],
  ["nym", "nym"],
] as const) {
  it("reconciles repeat and deletion counts on " + suite, () => {
    const rows = records("repeat-evidence/" + suite + "-factorial");
    const rescue = records("repeat-evidence/" + suite + "-rescue");
    const direct = records("repeat-evidence/deletions-" + suite);
    const ref = JSON.parse(
      readFileSync("docs/research/repeat-evidence/" + suite + "-reference.json", "utf8"),
    );
    expect(sum(direct, "singles")).toBe(ref.eligible);
    expect(sum(direct, "crossed")).toBe(ref.crossing);
    expect(sum(direct, "lost")).toBe(ref.lost);
    expect(sum(direct, "remote")).toBe(ref.lost);
    if (backend !== "nym") {
      const archive = records("remote-deletions").find(
        (v) => v.backend === backend && v.mode === "default",
      )!;
      expect([ref.corpus, ref.predictions, ref.reference, ref.losses]).toEqual([
        archive.corpus,
        archive.predictions,
        archive.outputs,
        archive.witnesses,
      ]);
    }
    for (const source of ["supplied", "withheld"])
      for (const mode of ["normal", "restored"]) {
        const cell = rows.filter((r) => r.evidence === source && r.control === mode);
        expect(sum(cell, "eligible")).toBe(ref.eligible);
        expect(
          sum(
            cell.filter((r) => r.deletion === "loss"),
            "eligible",
          ),
        ).toBe(ref.lost);
        const valid = ref.eligible - sum(cell, "excluded");
        if (mode === "restored") expect(sum(cell, "controlIntact")).toBe(valid);
        if (source === "supplied") expect(sum(cell, "sameLineAsBaseline")).toBe(valid);
      }
    expect(
      sum(
        rescue.filter((r) => r.deletion === "loss"),
        "count",
      ),
    ).toBe(ref.lost);
    const extra = rows.filter(
      (r) => r.evidence === "withheld" && r.control === "normal" && r.deletion === "other",
    );
    expect(
      sum(
        rescue.filter((r) => r.deletion === "other"),
        "count",
      ),
    ).toBe(sum(extra, "loss"));
    for (const r of direct) {
      expect(+r.strict!).toBeLessThanOrEqual(+r.jointOnly!);
      expect(+r.jointOnly!).toBeLessThanOrEqual(+r.pairsLost!);
      expect(+r.pairsLost!).toBeLessThanOrEqual(+r.pairsAtRisk!);
    }
  });
}
it("counts actual technical deletion opportunities by view on Edition 2", () => {
  const rows = records("repeat-evidence/deletions-public");
  expect(rows).toHaveLength(15);
  for (const r of rows) {
    expect(+r.documents!).toBe(96);
    expect(+r.regions!).toBe(152);
    expect(+r.eligible!).toBeLessThanOrEqual(+r.distinctEligibleAcrossGroups!);
    expect(+r.atRisk!).toBeLessThanOrEqual(+r.singles!);
    expect(+r.lost!).toBeLessThanOrEqual(+r.atRisk!);
  }
});
