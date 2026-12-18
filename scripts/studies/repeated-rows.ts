import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { fieldsFor, render, type Example } from "../benchmark/corpus.ts";
import type { Case } from "../climb/data.ts";
import type { Prediction } from "../climb/evaluate.ts";

const prompts = {
  en: ["completed by", "shipment for", "moved to"],
  de: ["bearbeitet von", "Versand für", "umgezogen nach"],
  pl: ["wykonane przez", "przesyłka dla", "przeniesiono do"],
} as const;

export const rowCount = 6;
export type Pair = [Case, Case];

const makePair = (
  serial: number,
  renderRow: (id: number) => ReturnType<typeof render>,
  format: string,
): Pair => {
  const rows = Array.from({ length: rowCount }, (_, index) => {
    const scale = 10 ** index;
    return renderRow(scale + ((serial * 31) % (9 * scale)));
  });
  const pack = (ordered: typeof rows) => {
    let input = "";
    const gold = [];
    for (const row of ordered) {
      const offset = input.length;
      for (const { start, end, type } of row.gold)
        gold.push({ start: start + offset, end: end + offset, type });
      input += row.input + "\n";
    }
    if (condense(input).text !== ordered[0]!.input + "\n") throw new Error("Expected one template");
    return { input, gold, format, id: String(serial) };
  };
  return [pack(rows), pack([rows.at(-1)!, ...rows.slice(1, -1), rows[0]!])];
};

const sensitive = (locale: Example["locale"], index: number, serial: number) => {
  const fields = fieldsFor(locale, serial);
  const name = ["{name}", "{spaced}", "{upper}", "{name}"][Math.floor(index / 3) % 4]!;
  const field = [name, "{org}", "{address}"][index % 3]!;
  const prompt = prompts[locale][index % 3]!;
  const renderRow = (id: number) =>
    render("queue: batch [" + id + "] " + prompt + " " + field + " | pending confirmation", fields);
  return makePair(serial, renderRow, ["name", "company", "address"][index % 3]!);
};

export function* repeatedPairs(rounds: number): Generator<Pair, void> {
  let serial = 828000;
  for (const locale of ["en", "de", "pl"] as const) {
    for (let index = 0; index < rounds * 3; index++) yield sensitive(locale, index, serial++);
  }
  for (const component of [
    "Server Pool",
    "Sync Cluster",
    "Disk Cache",
    "Event Stream",
    "Client Registry",
    "Job Runner",
    "Queue Handler",
    "Panel Layout",
  ]) {
    for (const status of [
      "disabled",
      "under review",
      "retry pending",
      "active",
      "running",
      "awaiting update",
      "unavailable",
      "reset complete",
    ]) {
      for (let repeat = 0; repeat < 8; repeat++)
        yield makePair(
          serial++,
          (id) => ({
            input: "worker: batch [" + id + "] " + component + " | scheduled check: " + status,
            gold: [],
          }),
          "clean",
        );
    }
  }
}

// Both documents have a trailing newline. Only the two end rows have
// exchanged positions. Match a row by its complete source text.
export const transfer = (source: string, target: string, predictions: Prediction[]) => {
  const rows = Array.from(source.matchAll(/[^\n]+\n/g), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    offset: target.indexOf(match[0]) - match.index,
  }));
  return predictions.map((entry) => {
    const row = rows.find(({ start, end }) => start <= entry.start && end >= entry.end);
    if (!row || row.start + row.offset < 0)
      throw new Error("Cannot map prediction to a single row");
    return { ...entry, start: entry.start + row.offset, end: entry.end + row.offset };
  });
};

export const union = (first: Prediction[], second: Prediction[]) => {
  const spans = new Map<string, Prediction>();
  for (const entry of [...first, ...second]) {
    const key = [entry.start, entry.end, entry.detector, entry.type].join(":");
    if ((spans.get(key)?.score ?? -1) < entry.score) spans.set(key, entry);
  }
  return [...spans.values()].sort((a, b) => a.start - b.start || a.end - b.end);
};
