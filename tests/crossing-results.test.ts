import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { policies } from "../scripts/studies/crossing-policy.ts";

const csv = (name: string) => {
  const [header, ...lines] = readFileSync("docs/research/crossing/" + name + ".csv", "utf8")
    .trim()
    .split("\n");
  const keys = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (values.length !== keys.length) throw Error("Inconsistent row in " + name);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
  });
};
const scores = csv("score"),
  trace = csv("trace"),
  stages = csv("stages");
const total = (rows: Record<string, string>[], key: string) =>
  rows.reduce((n, r) => n + Number(r[key]), 0);

it("partitions mapped slots by geometry and reconciles final crossings with interventions", () => {
  for (const r of trace) {
    expect(Number(r.mapped)).toBe(+r.unchanged! + +r.crossing! + +r.disjoint! + +r.other!);
    expect(Number(r.finalCross)).toBe(+r.prefixLetters! + +r.prefixSyntax!);
    if (r.suite === "reset") expect(r.mapped).toBe(r.exact);
  }
  for (const suite of ["clients", "incidents", "reset"]) {
    const paths = stages.filter((r) => r.suite === suite);
    const panel = suite === "reset" ? suite : "names-" + suite;
    const r = trace.find((x) => x.suite === panel && x.format === "all")!;
    expect(total(paths, "mentions")).toBe(+r.finalCross!);
    expect(total(paths, "localOnly")).toBe(+r.finalCross!);
    expect(total(paths, "rulesOnly")).toBe(0);
    expect(
      total(
        paths.filter((p) => p.firstFinalHit === "prediction"),
        "mentions",
      ),
    ).toBe(+r.sameRaw!);
  }
  expect(total(stages, "returnedAtRepeats")).toBe(160);
});
it("reconciles changed documents with digests, including unchanged suites", () => {
  const changes = csv("digests");
  for (const salt of ["0", "1"])
    for (const policy of policies) {
      const rows = scores.filter(
        (r) => r.format === "all" && r.salt === salt && r.policy === policy,
      );
      expect(rows).toHaveLength(21);
      expect(total(rows, "docs")).toBe(44096);
      for (const row of rows) {
        const evidence = changes.find(
          (d) => d.suite === row.suite && d.salt === salt && d.policy === policy,
        );
        expect(Number(evidence?.documents ?? 0)).toBe(+row.changed!);
        if (evidence) expect(evidence.orderedChanges).toMatch(/^[a-f0-9]{64}$/);
        const detail = scores.filter(
          (r) =>
            r.suite === row.suite && r.format !== "all" && r.salt === salt && r.policy === policy,
        );
        if (detail.length)
          for (const key of Object.keys(row).slice(4))
            expect(total(detail, key)).toBe(Number(row[key]));
      }
      if (policy === "display") {
        expect(["changed", "ranges", "restored"].map((k) => total(rows, k))).toEqual([
          1511, 1986, 3972,
        ]);
        for (const key of [
          "lost",
          "gained",
          "repaired",
          "damaged",
          "changedFake",
          "churn",
          "newLiteral",
          "newAlarm",
          "newWhole",
          "newUnsafe",
          "newInvalid",
          "styleFailure",
          "newRepeat",
          "newConflict",
        ])
          expect(total(rows, key)).toBe(0);
      }
      if (policy === "move") expect(total(rows, "lost")).toBe(56);
      if (policy === "pipe") expect(total(rows, "churn")).toBe(143);
    }
});
it("counts paired edit regressions separately from changes resolved", () => {
  for (const row of csv("edits")) {
    expect(+row.candidateChanged!).toBe(+row.baselineChanged! + +row.newChanges! - +row.resolved!);
    if (row.policy === "display") expect(+row.newChanges!).toBe(0);
    if (row.policy === "guarded" && row.edit === "mixed") expect(+row.newChanges!).toBe(61);
  }
});
