import { it, expect } from "vite-plus/test";
import { accentCases } from "../scripts/studies/accents.ts";
import { accentReport } from "../scripts/studies/accent-score.ts";

it("reports whole-document replacement even when it covers every identifying character", () => {
  const row = accentCases("development")[0]!;
  const report = accentReport();
  const spans = [{ sourceStart: 0, sourceEnd: row.input.length, fake: "address" }];
  report.record(
    row,
    { output: "a", spans: [], unsafe: true },
    { output: "b", spans, unsafe: false },
  );
  expect(report.summary().all!.after).toMatchObject({ incomplete: 0, unsafe: 0, blanket: 1 });
});

it("keeps complete coverage distinct from reusing one replacement for the same name", () => {
  const rows = accentCases("development").filter((row) => row.id.endsWith("/repeat"));
  const report = accentReport();
  for (const row of rows.slice(0, 2)) {
    const [mention, field] = row.gold;
    const spans = row.gold.map(({ start, end }, index) => ({
      sourceStart: start,
      sourceEnd: end,
      fake: index ? "Lee" : "LEE",
    }));
    const first = { spans, output: "a", unsafe: false };
    const split = [
      { sourceStart: mention!.start, sourceEnd: mention!.end - 1, fake: "A" },
      { sourceStart: mention!.end - 1, sourceEnd: mention!.end, fake: "B" },
      { sourceStart: field!.start, sourceEnd: field!.end, fake: "Lee" },
    ];
    report.record(row, first, { spans: split, output: "b", unsafe: false });
  }
  const groups = report.summary();
  expect(groups.repeat).toMatchObject({
    before: { documents: 2, incomplete: 0, comparable: 2, identical: 0, sameIgnoringCase: 2 },
    after: { documents: 2, incomplete: 0, comparable: 0 },
    lostLink: 2,
    gainedLink: 0,
    changes: { lost: 0, damaged: 0 },
  });
  expect(groups["repeat/NFD"]!.lostLink).toBe(1);
});

it("keeps accent forms canonically equivalent and labels offsets in each actual input", () => {
  const seen = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    const rows = accentCases(split);
    expect(rows).toHaveLength(4608);
    for (const [index, row] of rows.entries()) {
      const { id, input, gold, controls } = row;
      if (seen.has(input)) throw Error("Duplicate " + id);
      seen.add(input);
      const role = id.split("/").at(-1);
      if (id.includes("/NFD/")) {
        const other = rows[index - 4]!;
        if (
          other.id !== id.replace("/NFD/", "/NFC/") ||
          other.input.normalize("NFC") !== input.normalize("NFC")
        )
          throw Error(id);
      }
      if (role === "status") {
        if (gold.length || controls.length) throw Error(id);
        continue;
      }
      const words = gold.map((mark) => input.slice(mark.start, mark.end));
      if (role === "action") {
        const action = controls[0]!;
        if (
          words[0]!.includes(" ") ||
          action.start !== gold[0]!.end + 1 ||
          !/^\p{L}[\p{M}\p{L} ]+$/u.test(input.slice(action.start, action.end))
        )
          throw Error(id);
      } else if (!words[0]?.includes(" ") || controls.length) throw Error(id);
      if (role === "repeat") {
        // Uppercasing Weiß expands ß to SS and cannot be reversed by lowercasing.
        const name = words[1]!.normalize("NFC");
        const variants = [name, name.toLowerCase(), name.toUpperCase()];
        const style = Number(id.split("/")[3]);
        if (variants[style] !== words[0]!.normalize("NFC")) throw Error(id);
      }
    }
  }
});
