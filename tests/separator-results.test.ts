import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { formats, separatorCases } from "../scripts/studies/separator-cases.ts";

const directory = "docs/research/separator-validation/";
const authors = ["infra", "product"];
const read = (author: string, salt: string) => {
  const [header, ...lines] = readFileSync(directory + author + ".csv", "utf8")
    .trim()
    .split("\n");
  const keys = header!.split(",").slice(2);
  const groups = new Map<string, Record<string, number>>();
  for (const line of lines) {
    const [index, group, ...values] = line.split(",");
    if (index !== salt) continue;
    expect(values).toHaveLength(keys.length);
    expect(groups.has(group!)).toBe(false);
    groups.set(group!, Object.fromEntries(keys.map((k, i) => [k, Number(values[i])])));
  }
  return groups;
};
it("reconciles roles, renderings and layouts independently for each panel and salt", () => {
  for (const author of authors) {
    for (const salt of ["0", "1"]) {
      const groups = read(author, salt);
      const all = groups.get("all")!;
      const layouts = [...groups.keys()].filter((name) => name.startsWith("layout-"));
      expect(layouts).toHaveLength(24);
      expect(all.docs).toBe(9216);
      expect(all.edit).toBe(1536);
      expect(groups.get("plain")!.changed).toBe(0);
      expect(groups.get("changed")!.docs).toBe(all.changed);
      for (const partition of [["person", "control", "inverted", "alias"], formats, layouts]) {
        for (const key of Object.keys(all).slice(0, -4)) {
          const sum = partition.reduce((total, group) => total + groups.get(group)![key]!, 0);
          expect(sum, [author, salt, key].join("/")).toBe(all[key]);
        }
      }
      expect(all.frames).toBe(layouts.filter((k) => groups.get(k)!.changed).length);
      expect(all.lostFrames).toBe(layouts.filter((k) => groups.get(k)!.lost).length);
      const infra = author === "infra";
      expect(all).toMatchObject({
        changed: infra ? 518 : 342,
        external: infra ? 473 : 321,
        internal: infra ? 68 : 21,
        lossDocuments: all.internal,
        lost: 2 * all.internal!,
        letters: 0,
        newKeepFailed: infra ? 538 : 338,
        oldKeepFailed: 0,
        ownerKeepFailed: 0,
        redactFailed: 0,
        externalKeepFailed: all.external,
        exactPrediction: infra ? 3 : 4,
        exactKeepFailed: 0,
        directDifferent: all.internal! + all.external!,
        conflictingDocuments: 0,
      });
      expect(all.shownKeepFailed! + all.exactPrediction!).toBe(all.directDifferent);
      expect(groups.get("changed")!.json).toBe(0);
      expect(groups.get("person")!.lost).toBe(0);
      for (const key of [
        "damaged",
        "newWhole",
        "newDesktopWhole",
        "newLiteral",
        "newUnsafe",
        "newAlarm",
        "newInvalid",
        "newInvalidJSON",
        "styleFailure",
        "newEdit",
      ])
        expect(all[key]).toBe(0);
    }
  }
});

interface WorkerPanel {
  suite: string;
  corpus: string;
  pairedOutputs: string;
}
interface WorkerPass {
  mode: string;
  outputs: string;
  reference: string;
  summary: {
    suite: string;
    unique: number;
    changed: number;
    corrections: number;
    undo: number;
    mismatches: number;
  }[];
}
it("includes every moved range's three manual requests in both worker comparisons", () => {
  const report = JSON.parse(readFileSync(directory + "worker.json", "utf8")) as {
    requests: number;
    panels: WorkerPanel[];
    passes: WorkerPass[];
  };
  const suites = authors.map((author) => "separator-" + author);
  expect(report.panels.map((p) => p.suite)).toEqual(suites);
  for (const [i, panel] of report.panels.entries()) {
    expect(panel.corpus).toBe(digest(separatorCases(authors[i]!)));
    expect(panel.pairedOutputs).toMatch(/^[a-f0-9]{64}$/);
  }
  expect(report.passes.map((p) => p.mode)).toEqual(["original", "candidate"]);
  for (const pass of report.passes) {
    expect(pass.outputs).toMatch(/^[a-f0-9]{64}$/);
    expect(pass.outputs).toBe(pass.reference);
    expect(pass.summary.map((s) => s.suite)).toEqual(suites);
    let requests = 0;
    for (const [i, row] of pass.summary.entries()) {
      const all = read(authors[i]!, "0").get("all")!;
      expect(row.changed).toBe(all.changed);
      expect(row.unique).toBeGreaterThanOrEqual(row.changed);
      expect(row.corrections).toBe(3 * (all.external! + all.internal!));
      expect(row.mismatches).toBe(0);
      requests += row.unique + row.corrections + row.undo;
    }
    expect(requests).toBe(report.requests);
  }
});
