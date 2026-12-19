import { expect, it } from "vite-plus/test";
import { serviceCells, servicePairs } from "../scripts/studies/service-pairs.ts";
import { serviceAlarmGroups, serviceReport } from "../scripts/studies/service-score.ts";

it("reproduces the familiar documents except for the commercial-only layout", () => {
  const reference = servicePairs("confirm").filter((row) => row.format !== "parties");
  const actual = serviceCells[0]!.rows();
  expect(
    actual.map((row) => ({
      ...row,
      id: row.id.replace("familiar/familiar/familiar/", "confirm/"),
    })),
  ).toEqual(reference);
});

it("keeps every technical case paired with its alias and unrelated controls", () => {
  expect(serviceCells).toHaveLength(8);
  const documents = new Set<string>();
  for (const cell of serviceCells) {
    const rows = cell.rows();
    const report = serviceReport();
    expect(rows).toHaveLength(1260);
    expect(new Set(rows.map((row) => row.input)).size).toBe(1260);
    for (const row of rows) {
      documents.add(row.input);
      const marks = [...row.gold, ...row.controls].sort((a, b) => a.start - b.start);
      if (
        marks.some(
          ({ start, end }, index) =>
            start < (marks[index - 1]?.end ?? 0) || end <= start || end > row.input.length,
        )
      )
        throw new Error(row.id);
      report.record(
        row,
        row.gold.map(({ start, end }) => ({ sourceStart: start, sourceEnd: end })),
      );
    }
    expect(report.summary()).toMatchObject({ groups: 180, allExact: 180 });
  }
  // Substituting a person removes the service factor.
  expect(documents.size).toBe(9360);
});

it("counts a group only once when two spellings improve and another still raises an alarm", () => {
  const report = serviceAlarmGroups();
  const hit = [{ sourceStart: 0, sourceEnd: 1 }];
  for (const row of serviceCells[0]!.rows()) {
    const [, , , index, style, format] = row.id.split("/");
    const after = index === "0" && style === "1" && format === "event" ? hit : [];
    report.record(row, hit, after);
  }
  expect(report.summary()).toEqual({ alarmGroups: 60, clearedGroups: 59 });
});
