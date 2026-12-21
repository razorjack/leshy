import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { WordSplitter } from "../../../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../../../src/core/detect/semantic/repeatedLines.ts";
import { digest } from "../../climb/score.ts";

export const views = ["plain", "block", "target", "early", "late"] as const;
export type View = (typeof views)[number];
export const sides = ["positive", "clean"] as const;
export type Side = (typeof sides)[number];
export const roles = ["person", "org", "address"] as const;
type Role = (typeof roles)[number] | "tech";
export interface Incident {
  id: string;
  family: number;
  locale: string;
  note: string;
  positive: string;
  clean: string;
}
interface Mark {
  id: string;
  role: Role;
  group: string;
  ambiguous: boolean;
  start: number;
  end: number;
}
export interface Row {
  input: string;
  marks: Mark[];
  side: Side;
}
export const open = "\x1b[1;35m",
  close = "\x1b[0m";
export const strip = (input: string) => input.replaceAll(open, "").replaceAll(close, "");
const pattern = /\{\{(person|org|address|tech):([a-z][a-z0-9]*)(\??)\|([^{}|\r\n]+)\}\}/gu;
const splitter = new WordSplitter();
const logs = Array.from({ length: 44 }, (_, index) => {
  const task = [
    "read",
    "write",
    "sync",
    "fetch",
    "parse",
    "drain",
    "check",
    "load",
    "seek",
    "reset",
    "flush",
  ][index % 11];
  const resource = ["queue", "buffer", "file", "stream"][Math.floor(index / 11)];
  return "trace " + task + " " + resource + " bytes=" + (10 + index) + " ok";
});

export const render = (incident: Incident, side: Side, view: View): Row => {
  const source = incident[side];
  assert(!/[\uD800-\uDFFF]/u.test(source) && !source.includes("\x1b"));
  const marks: Mark[] = [];
  let input = view === "block" ? open : "",
    cursor = 0;
  const groups = new Map<string, Role>();
  for (const match of source.matchAll(pattern)) {
    const role = match[1] as Role,
      group = match[2]!,
      ambiguous = Boolean(match[3]),
      value = match[4]!;
    assert(value.trim() === value && /[\p{L}\p{N}]/u.test(value));
    assert(!ambiguous || (role !== "tech" && incident.note.trim().length > 0));
    assert(!groups.has(group) || groups.get(group) === role);
    groups.set(group, role);
    input += source.slice(cursor, match.index);
    if (view === "target") input += open;
    const start = input.length;
    input += value;
    marks.push({
      id: incident.id + "/" + side + "/" + marks.length,
      role,
      group,
      ambiguous,
      start,
      end: input.length,
    });
    if (view === "target") input += close;
    cursor = match.index + match[0].length;
  }
  input += source.slice(cursor);
  if (view === "block") input += close;
  assert(!source.replace(pattern, "").includes("{{"));
  assert(marks.some((m) => m.role === "tech"));
  assert.equal(
    marks.some((m) => m.role !== "tech" && !m.ambiguous),
    side === "positive",
  );
  if (side === "clean") assert(marks.every((m) => m.role === "tech"));
  assert.equal(strip(input), source.replace(pattern, "$4"));
  if (view === "early" || view === "late") {
    const offset = view === "early" ? 3 : logs.length - 3;
    const prefix = logs.slice(0, offset).join("\n") + "\n";
    input = prefix + input + "\n" + logs.slice(offset).join("\n");
    for (const mark of marks) {
      mark.start += prefix.length;
      mark.end += prefix.length;
    }
    assert(Array.from(splitter.split(condense(input).text)).length > 250);
  }
  const matches = [...source.matchAll(pattern)];
  for (const [i, m] of marks.entries()) assert.equal(input.slice(m.start, m.end), matches[i]![4]);
  return { input, marks, side };
};

const groupCounts = (row: Row) => {
  const counts: Record<string, number> = {};
  for (const mark of row.marks)
    if (mark.role !== "tech") counts[mark.group] = (counts[mark.group] ?? 0) + 1;
  return counts;
};
export const folder = "scripts/edition2/panel/fixtures";
export const readPanel = () => {
  const files = [],
    incidents: Incident[] = [];
  const ids = new Set<string>(),
    texts = new Set<string>();
  for (const author of ["a", "b", "c"]) {
    const bytes = readFileSync(folder + "/" + author + ".json");
    const cases: Incident[] = JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(bytes));
    assert.equal(cases.length, 32);
    files.push({
      author,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    for (const item of cases) {
      assert.deepEqual(Object.keys(item).sort(), [
        "clean",
        "family",
        "id",
        "locale",
        "note",
        "positive",
      ]);
      assert(/^[abc]\d\d$/.test(item.id) && item.id[0] === author && !ids.has(item.id));
      assert(typeof item.note === "string" && Number.isInteger(item.family));
      ids.add(item.id);
      for (const side of sides) {
        const { input } = render(item, side, "plain");
        assert(!texts.has(input), "Duplicate " + item.id);
        texts.add(input);
      }
      incidents.push(item);
    }
  }
  for (const locale of ["en", "de", "pl"])
    for (let family = 1; family <= 8; family++) {
      const cell = incidents.filter((i) => i.locale === locale && i.family === family);
      assert.equal(cell.length, 4);
      assert.equal(new Set(cell.map((i) => i.id[0])).size, 3);
    }
  const counts = incidents.map((i) => {
    const row = render(i, "positive", "plain"),
      clean = render(i, "clean", "plain");
    return {
      id: i.id,
      author: i.id[0],
      family: i.family,
      locale: i.locale,
      groups: groupCounts(row),
      ...Object.fromEntries(
        [...roles, "tech"].map((r) => [r, row.marks.filter((m) => m.role === r).length]),
      ),
      ambiguous: row.marks.filter((m) => m.ambiguous).length,
      controlTech: clean.marks.length,
    };
  });
  const rendered = views.map((view) =>
    digest(incidents.flatMap((i) => sides.map((side) => render(i, side, view)))),
  );
  return { incidents, manifest: { files, counts, rendered } };
};
