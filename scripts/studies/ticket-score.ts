import type { Ticket } from "./ticket-scope.ts";
import type { Prediction } from "../climb/evaluate.ts";

type Range = Ticket["target"];
export type TicketEdit = Range & { fake: string };
export type TicketResult = {
  raw: Prediction[];
  whole: TicketEdit[];
  split?: TicketEdit[];
};

export const mask = ({ start, end }: Range, spans: Range[]) => {
  const values = new Uint8Array(end - start);
  for (const span of spans) {
    const from = Math.max(start, span.start);
    const to = Math.min(end, span.end);
    if (from < to) values.fill(1, from - start, to - start);
  }
  return values.join("");
};

const exact = (range: Range, edits: TicketEdit[]) =>
  edits.find((span) => span.start === range.start && span.end === range.end)?.fake.toLowerCase();

const surname = (range: Range, edits: TicketEdit[]) => {
  const words = exact(range, edits)?.split(/\s+/);
  return words?.length === 2 ? words[1] : undefined;
};

export const ticketLink = (row: Ticket, edits: TicketEdit[]) => {
  if (row.family === "business") return "unscored";
  const word = exact(row.target, edits);
  const remote = surname(row.declaration, edits);
  const local = row.local ? surname(row.local, edits) : undefined;
  if (!word || !remote || (row.local && !local)) return "unscored";
  if (word === remote) return word === local ? "both" : "remote";
  return word === local ? "local" : "neither";
};

const status = (value: string) => {
  if (!value.includes("1")) return "absent";
  return value.includes("0") ? "partial" : "full";
};

const outcome = () => ({
  full: 0,
  partial: 0,
  absent: 0,
  declarations: 0,
  incomplete: 0,
  local: 0,
  remote: 0,
  both: 0,
  neither: 0,
  unscored: 0,
});

const observe = (counts: ReturnType<typeof outcome>, row: Ticket, edits: TicketEdit[]) => {
  const value = mask(row.target, edits);
  counts[status(value)]++;
  counts[ticketLink(row, edits)]++;
  let declarations = mask(row.declaration, edits);
  counts.declarations++;
  if (declarations.includes("0")) counts.incomplete++;
  if (row.local) {
    counts.declarations++;
    const local = mask(row.local, edits);
    if (local.includes("0")) counts.incomplete++;
    declarations += local;
  }
  return { value, declarations };
};

export const differences = () => ({
  pairs: 0,
  changed: 0,
  lossRows: 0,
  gainRows: 0,
  lost: 0,
  gained: 0,
});

export const compare = (counts: ReturnType<typeof differences>, before: string, after: string) => {
  if (before.length !== after.length) throw Error("Different source ranges");
  counts.pairs++;
  if (before === after) return;
  counts.changed++;
  const { lost, gained } = counts;
  for (let i = 0; i < before.length; i++) {
    if (before[i] === after[i]) continue;
    if (before[i] === "1") counts.lost++;
    else counts.gained++;
  }
  if (counts.lost > lost) counts.lossRows++;
  if (counts.gained > gained) counts.gainRows++;
};

const totals = () => ({
  documents: 0,
  crossing: 0,
  whole: outcome(),
  eligible: outcome(),
  split: outcome(),
  target: differences(),
  declarations: differences(),
  rawEffect: differences(),
  wholeEffect: differences(),
  splitEffect: differences(),
});
type Counts = ReturnType<typeof totals>;

const dimensions = (row: Ticket) => [
  "all",
  "family/" + row.family,
  "layout/" + row.layout,
  "gap/" + row.gap,
  "order/" + (row.first ? "before" : "after"),
  "relation/" + row.relation,
  "family-relation/" + row.family + "/" + row.relation,
  "order-relation/" + (row.first ? "before" : "after") + "/" + row.relation,
];

export const ticketReport = () => {
  const groups: Record<string, Counts> = {};
  const record = (
    row: Ticket,
    result: TicketResult,
    other?: { row: Ticket; result: TicketResult },
  ) => {
    if (row.matched !== Boolean(other))
      throw Error("Supply the rotated result only for matching rows");
    if (other && row.id.replace(/\/match$/, "/other") !== other.row.id)
      throw Error("Mismatched pair");
    const arm = row.matched ? "match" : "other";
    for (const dimension of dimensions(row)) {
      const key = [row.role, arm, dimension].join("/");
      const counts = (groups[key] ??= totals());
      counts.documents++;
      const whole = observe(counts.whole, row, result.whole);
      if (other) {
        compare(
          counts.rawEffect,
          mask(other.row.target, other.result.raw),
          mask(row.target, result.raw),
        );
        compare(counts.wholeEffect, mask(other.row.target, other.result.whole), whole.value);
      }
      if (!result.split) {
        counts.crossing++;
        continue;
      }
      observe(counts.eligible, row, result.whole);
      const split = observe(counts.split, row, result.split);
      compare(counts.target, whole.value, split.value);
      compare(counts.declarations, whole.declarations, split.declarations);
      if (other?.result.split)
        compare(counts.splitEffect, mask(other.row.target, other.result.split), split.value);
    }
  };
  return { groups, record };
};
