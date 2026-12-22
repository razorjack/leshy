import type { ScrubResult } from "../../../src/core/types.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export interface Incident {
  id: string;
  label: string;
  decoy: string;
  technical: string;
  private: string;
  reference: string;
}

export const panel = () => {
  const cases: Incident[] = [];
  for (const author of ["ui", "ops", "data"]) {
    const path = new URL("../independent-" + author + ".json", import.meta.url);
    const rows: Incident[] = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(rows.length, 16);
    for (const row of rows) {
      assert.deepEqual(Object.keys(row).sort(), [
        "decoy",
        "id",
        "label",
        "private",
        "reference",
        "technical",
      ]);
      assert(row.id.startsWith(author) && /^\d\d$/.test(row.id.slice(author.length)));
      for (const name of [row.label, row.decoy]) assert(/^\S+ \S+$/u.test(name), row.id);
      for (const line of [row.technical, row.private, row.reference]) {
        assert.equal(line.split("@@").length, 2);
        assert(!/[\r\n]/.test(line));
      }
      assert.notEqual(row.private, row.technical);
      assert.notEqual(row.label, row.decoy);
      cases.push(row);
    }
  }
  assert.equal(new Set(cases.map((row) => row.id)).size, cases.length);
  return cases;
};

export const expand = (incident: Incident) => {
  const { label, decoy, id } = incident;
  const references = {
    exact: label,
    compact: label.replace(" ", ""),
    last: label.split(" ")[1]!,
    unrelated: decoy,
  };
  return (["technical", "private"] as const).flatMap((role) => {
    const local = incident[role].replace("@@", () => label);
    return Object.entries(references).flatMap(([relation, person]) => {
      const remote = incident.reference.replace("@@", () => person);
      return ["local", "remote"].map((first) => {
        const localFirst = first === "local";
        const input = localFirst ? local + "\n" + remote : remote + "\n" + local;
        const lineStart = localFirst ? 0 : remote.length + 1;
        const localStart = lineStart + incident[role].indexOf("@@");
        const remoteStart = (localFirst ? local.length + 1 : 0) + incident.reference.indexOf("@@");
        return {
          id,
          role,
          relation,
          first,
          input,
          line: { start: lineStart, end: lineStart + local.length },
          local: { start: localStart, end: localStart + label.length },
          remote: { start: remoteStart, end: remoteStart + person.length },
        };
      });
    });
  });
};
export type Example = ReturnType<typeof expand>[number];

export interface Range {
  start: number;
  end: number;
}
export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
export const inside = (a: Range, b: Range) => b.start <= a.start && a.end <= b.end;

const key =
  /(?:^|[^\p{L}\p{N}_.-])["']?(?:button|label|title|caption|menu|service|component|action|command|event|job|task)["']?[ \t]*[:=][ \t]*$/iu;
const quoted = /(["'])([\p{L}\p{M}'’-]+ [\p{L}\p{M}'’-]+)\1/gu;

export const select = (input: string, keyed: boolean) => {
  const regions: Range[] = [];
  for (const match of input.matchAll(quoted)) {
    if (keyed && !key.test(input.slice(0, match.index))) continue;
    const start = match.index + 1;
    regions.push({ start, end: start + match[2]!.length });
  }
  return regions;
};

export const mask = (input: string, region: Range, result: ScrubResult) =>
  Array.from(input.slice(region.start, region.end).matchAll(/[\p{L}\p{N}]/gu), (m) => {
    const i = region.start + m.index;
    return result.replacements.some((e) => e.sourceStart <= i && e.sourceEnd >= i + m[0].length)
      ? "1"
      : "0";
  }).join("");
