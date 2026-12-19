import { normalise } from "../generate/derive.ts";
import type { Span } from "../types.ts";
import { isLegalForm, tradingName } from "./companies.ts";
import { isDisplayName } from "./names.ts";

const declarations = (settled: Span[]) => {
  const people = new Set<string>();
  const fixed = new Set<number>();
  const companies = new Set<string>();
  for (const seed of settled) {
    if (seed.source !== "semantic") fixed.add(seed.start);
    if (seed.source !== "key-context") continue;
    if (seed.type === "person" && isDisplayName(seed.text))
      people.add(normalise(seed.text, "person"));
    if (seed.type === "org") companies.add(normalise(tradingName(seed.text), "person"));
  }
  for (const company of companies) people.delete(company);
  return { people, fixed };
};

const repeatedNames = (input: string, repeats: Span[], people: Set<string>) => {
  const names = new Map<number, Span>();
  for (const repeat of repeats) {
    if (repeat.type !== "person" || repeat.source !== "key-context" || repeat.name) continue;
    if (!people.has(normalise(repeat.text, "person"))) continue;
    const suffix = /^[ \t]+([\p{L}.]+)/u.exec(input.slice(repeat.end, repeat.end + 32))?.[1];
    if (suffix && isLegalForm(suffix)) continue;
    const previous = names.get(repeat.start);
    if (!previous || previous.end < repeat.end) names.set(repeat.start, repeat);
  }
  return names;
};

const fragmentEnd = (spans: Span[], index: number, name: Span, fixed: Set<number>) => {
  let cursor = name.start;
  for (let next = index; next < spans.length; next++) {
    const part = spans[next]!;
    if (part.validated || fixed.has(part.start) || part.end > name.end || part.start < cursor)
      break;
    if (part.type !== "person" && part.type !== "org" && part.type !== "address") break;
    const gap = name.text.slice(cursor - name.start, part.start - name.start);
    if (!/^[ \t\p{M}]*$/u.test(gap)) break;
    if (part.end === name.end) return next;
    cursor = part.end;
  }
  return undefined;
};

// Gap filling can cover every letter but produce unrelated fakes for a
// single name. Reconcile only an already eligible repeat with exact edges.
export const joinDeclaredNames = (
  input: string,
  spans: Span[],
  repeats: Span[],
  settled: Span[],
) => {
  if (!repeats.length || !settled.some((span) => span.source === "semantic")) return spans;
  const { people, fixed } = declarations(settled);
  if (!people.size) return spans;
  const names = repeatedNames(input, repeats, people);
  if (!names.size) return spans;
  const result: Span[] = [];
  for (let index = 0; index < spans.length; index++) {
    const current = spans[index]!;
    const name = names.get(current.start);
    if (!name || (name.end === current.end && current.type === "person")) {
      result.push(current);
      continue;
    }
    const last = fragmentEnd(spans, index, name, fixed);
    if (last === undefined) result.push(current);
    else {
      result.push(name);
      index = last;
    }
  }
  return result;
};
