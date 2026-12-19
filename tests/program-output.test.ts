import { expect, it } from "vite-plus/test";
import { programCases } from "../scripts/studies/program-output.ts";
import { inferWords, programStudy } from "../scripts/studies/program-score.ts";

it("infers a surname from program text and an export without consulting replacement spans", () => {
  const text = "On branch main";
  const same = inferWords(text, 'On kuhn main\nfull_name="Muriel Kuhn"');
  expect([...same.linked]).toEqual(["branch"]);
  const separate = inferWords(text, 'full_name="Muriel Fox"\nOn kuhn main');
  expect(separate.linked.size).toBe(0);
  expect([...separate.changed]).toEqual(["branch"]);
  expect(inferWords(text, 'On branch main\nfull_name="Muriel Branch"').linked.size).toBe(0);
  expect(inferWords(text, 'On kuhn adams main\nfull_name="Muriel Kuhn"').linked.size).toBe(0);
});

it("tests collisions, unrelated surnames and real repeats in both orders", async () => {
  const rows = programCases();
  expect(rows).toHaveLength(972);
  expect(new Set(rows.map((row) => row.input)).size).toBe(570);
  expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  for (const row of rows) {
    for (const mark of row.gold) {
      const value = row.input.slice(mark.start, mark.end);
      expect([row.surname, "Nina " + row.surname, "Nina Moreno"]).toContain(value);
    }
    if (row.role === "repeat") expect(row.gold).toHaveLength(2);
    else expect(row.controls).toHaveLength(1);
  }
  const sample = rows.filter((row) => row.id.startsWith("gitClean/branch/"));
  const study = await programStudy(sample, async () => []);
  for (const salt of ["default", "second"]) {
    expect(study.groups[salt + "/git/unrelated"]).toMatchObject({
      documents: 2,
      touched: 0,
      correct: 0,
    });
    expect(study.groups[salt + "/git/repeat"]).toMatchObject({
      documents: 2,
      consistent: 2,
      unsafe: 0,
    });
  }
  await expect(programStudy(sample, async () => null)).rejects.toThrow("Missing inference");
});
