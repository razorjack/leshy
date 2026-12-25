import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { families, namespace, panel, requestKey, salts, trials, type Ticket } from "./panel.ts";
import { load } from "./roster.ts";
import { view } from "./score.ts";
import { choose } from "./reader.ts";
import { surrounding } from "./search.ts";

const pairs = (parts: string[]) => {
  const tokens = new Set<string>();
  for (const part of parts) {
    const words =
      part
        .normalize("NFC")
        .toLowerCase()
        .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    for (let i = 1; i < words.length; i++) tokens.add(words[i - 1] + " " + words[i]);
  }
  return tokens;
};
export const bigrams = (first: string[], second: string[], query: string[]) => {
  const shared = pairs(query);
  const a = pairs(first),
    b = pairs(second);
  const choice = (exclusive: boolean) => {
    const hits = (line: Set<string>, other: Set<string>) =>
      [...line].some((p) => shared.has(p) && !(exclusive && other.has(p)));
    const left = hits(a, b),
      right = hits(b, a);
    if (left && right) return -2;
    if (!left && !right) return -1;
    return left ? 0 : 1;
  };
  return { all: choice(false), distinct: choice(true) };
};

const context = (ticket: Ticket, result: ScrubResult, line: number) => {
  const mark = ticket.marks[line]!;
  const start = ticket.input.lastIndexOf("\n", mark.start - 1) + 1;
  const end = start + ticket.input.split("\n")[line]!.length;
  const lines = result.output.split("\n");
  const shift = lines.slice(0, line).reduce((n, s) => n + s.length + 1, 0);
  const edits = result.replacements.filter((e) => e.sourceEnd > start && e.sourceStart < end);
  if (edits.some((e) => e.sourceStart < start || e.sourceEnd > end)) return null;
  const replacements = edits.map((e) => ({
    sourceStart: e.sourceStart - start,
    sourceEnd: e.sourceEnd - start,
    start: e.start - shift,
    end: e.end - shift,
  }));
  return surrounding(
    { start: mark.start - start, end: mark.end - start },
    { output: lines[line]!, replacements },
  );
};

export const analyze = (
  b: Ticket,
  c: Ticket,
  first: ScrubResult,
  reply: ScrubResult,
  short: boolean,
) => {
  const a = view(b, first),
    q = view(c, reply);
  const coverage = a.coverage.slice(0, 2) + q.coverage;
  const tail = (s: string) => (short ? s.split(/\s+/).at(-1)! : s);
  const baseline = choose(tail(a.values[0]!), tail(a.values[1]!), q.values[0]!);
  const lines = first.output.split("\n");
  if (lines.length !== 3 || reply.output.includes("\n"))
    return { coverage, baseline, search: { all: -1, distinct: -1 }, control: null };
  const search = bigrams([lines[0]!], [lines[1]!], [reply.output]);
  const x = context(b, first, 0),
    y = context(b, first, 1),
    z = context(c, reply, 0);
  const control = x && y && z ? bigrams(x, y, z) : null;
  return { coverage, baseline, search, control };
};

if (import.meta.main) {
  const [desktop, demo, out] = process.argv.slice(2);
  assert(desktop && demo && out);
  const lines = [
    "family,style,salt,policy,desktop,demo,desktopTemplate,demoTemplate,desktopSearch,demoSearch,desktopContext,demoContext,desktopDistinct,demoDistinct,desktopBlank,demoBlank,desktopTies,demoTies",
  ];
  for (const family of families) {
    for (const [i, salt] of salts.entries()) {
      const runs: ReturnType<typeof load>[] = [desktop, demo].map((d) => load(d, family, salt));
      assert.equal(runs[0]!.receipt.inputs, runs[1]!.receipt.inputs);
      for (const layout of panel(family)) {
        for (const format of ["full", "surname"]) {
          const cases = trials(layout).filter((t) => t.format === format);
          for (const policy of ["persistent", "document"] as const) {
            const scores = runs.map(({ index }) =>
              cases.map(({ b, c, reply }) => {
                const a = index.get(requestKey(b, salt))!;
                const q = index.get(requestKey(c, namespace(salt, policy, "C")))!;
                const result = analyze(b, c, a, q, format === "surname");
                const grade = (id: number | null) => {
                  if (id === null) return "?";
                  if (id < 0) return "-";
                  return id === reply ? "c" : "w";
                };
                return [
                  result.coverage,
                  grade(result.baseline),
                  grade(result.search.all),
                  grade(result.control?.all ?? null),
                  grade(result.search.distinct),
                  grade(result.control?.distinct ?? null),
                  Number(result.search.all === -2),
                ];
              }),
            );
            const columns = [0, 1, 2, 3, 4, 5, 6].flatMap((k) =>
              scores.map((rows) => rows.map((r) => r[k]).join("")),
            );
            lines.push([layout.id, format, i, policy, ...columns].join(","));
          }
        }
      }
    }
  }
  writeFileSync(out + "/bigrams.csv", lines.join("\n") + "\n", { flag: "wx" });
}
