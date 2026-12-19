import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import { accentExamples } from "./accents.ts";
import { mask } from "./ticket-score.ts";

const first = "TRACE".padEnd(24);
export const revisions = {
  original: first,
  word: "DEBUG".padEnd(24),
  width: "DEBUG".padEnd(34),
  one: "TRACE a".padEnd(24),
  nine: "TRACE a b c d e f g h i".padEnd(24),
  undo: first,
};

const filler = (size: number) => {
  const pattern = ["poll", "queue", "ok", "retry", "ready"];
  const lines: string[] = [];
  for (let i = 0; i < size; i += 5) lines.push(pattern.slice(0, Math.min(size - i, 5)).join(" "));
  return lines.join("\n") + "\n";
};

const line = (index: number) => {
  const items = accentExamples.development;
  const name = items[index]![0];
  if (index % 2 === 0) return { names: [name], left: "issue 42 / ", right: " / closed", words: 3 };
  return {
    names: [items[(index + 3) % items.length]![0], name, items[(index + 8) % items.length]![0]],
    left: "",
    right: "",
    words: 3,
  };
};

export const editCases = () => {
  const rows: Case[] = [];
  for (const index of accentExamples.development.keys()) {
    const { left, right, names, words } = line(index);
    for (const position of [300, 410, 419, 420, 438, 457]) {
      const before = filler(position - words - 1) + left;
      const tail = right + "\n" + filler(740 - position);
      for (const [format, prefix] of Object.entries(revisions)) {
        const start = prefix + "\n" + before;
        const input = start + names.join(" / ") + tail;
        const gold = names.map((name) => {
          const offset = input.indexOf(name, start.length);
          return { start: offset, end: offset + name.length, type: "person" };
        });
        rows.push({ input, format, gold, id: [index, position, format].join("/") });
      }
    }
  }
  return rows;
};

const focus = (row: Case, result: ScrubResult) => {
  const mark = row.gold[Math.floor(row.gold.length / 2)]!;
  const spans = result.replacements.map(({ sourceStart: start, sourceEnd: end, fake, type }) => ({
    start,
    end,
    fake,
    type,
  }));
  const bits = mask(mark, spans);
  const hits = spans.filter((s) => s.start < mark.end && s.end > mark.start);
  const mapping = hits.map((s) => [s.start - mark.start, s.end - mark.start, s.type, s.fake]);
  const exact = row.gold.every((g) =>
    spans.some((s) => s.start === g.start && s.end === g.end && s.type === g.type),
  );
  return { bits, mapping: digest(mapping), exact };
};

const totals = () => ({
  pairs: 0,
  maskChanges: 0,
  mappingChanges: 0,
  lost: 0,
  gained: 0,
  newMiss: 0,
  recovered: 0,
  full: 0,
  empty: 0,
  allExact: 0,
});

export const editReport = (rows: Case[], results: ScrubResult[]) => {
  if (rows.length !== results.length) throw Error("Missing edit result");
  const groups: Record<string, ReturnType<typeof totals>> = {};
  let original: ReturnType<typeof focus> | undefined;
  let baseline: string | undefined;
  let undoDifferences = 0;
  const order = Object.keys(revisions);
  for (const [i, row] of rows.entries()) {
    if (order[i % order.length] !== row.format) throw Error("Edit order mismatch");
    const result = results[i]!;
    const current = focus(row, result);
    if (row.format === "original") {
      original = current;
      baseline = digest(result);
    }
    if (!original) throw Error("Missing baseline");
    if (row.format === "undo" && baseline !== digest(result)) undoDifferences++;
    const previous = original.bits;
    const bits = current.bits;
    const previousBits = previous.split("");
    const style = row.gold.length === 1 ? "ticket" : "list";
    const position = row.id.split("/")[1];
    for (const item of ["all", style, style + "/" + position]) {
      const g = (groups[row.format + "/" + item] ??= totals());
      g.pairs++;
      g.maskChanges += Number(bits !== previous);
      g.mappingChanges += Number(current.mapping !== original.mapping);
      g.lost += Number(previousBits.some((v, j) => v === "1" && bits[j] === "0"));
      g.gained += Number(previousBits.some((v, j) => v === "0" && bits[j] === "1"));
      g.newMiss += Number(previous.includes("1") && !bits.includes("1"));
      g.recovered += Number(!previous.includes("1") && bits.includes("1"));
      g.full += Number(!bits.includes("0"));
      g.empty += Number(!bits.includes("1"));
      g.allExact += Number(current.exact);
    }
  }
  return { undoDifferences, groups };
};
