import { accentExamples } from "./accents.ts";
import type { PrecisionCase } from "./precision.ts";

const controls = [
  ["company", 'company="', '"', "org"],
  ["firm", "company=", " LLP", "org"],
  ["partnership", "Client: ", " LLP", "org"],
  ["account", 'account_name="', '"', "org"],
  ["address", 'address="', '"', "address"],
  ["road", "address=", " Avenue", "address"],
] as const;

// Reuse the same names as constituents of a firm or a street. In these
// readings both separators belong to the value, even between people.
export const listControls = (split: keyof typeof accentExamples) => {
  const values = accentExamples[split];
  const rows: PrecisionCase[] = [];
  for (const index of values.keys()) {
    const names = [0, 3, 5].map((offset) => values[(index + offset) % values.length]![0]);
    for (const separator of [" / ", " - ", " · "]) {
      const phrase = names.join(separator);
      for (const [format, prefix, suffix, type] of controls) {
        const input = prefix + phrase + suffix;
        const end = input.length - Number(suffix === '"');
        rows.push({
          id: [split, index, rows.length, format].join("/"),
          format,
          input,
          gold: [{ start: prefix.length, end, type }],
          controls: [{ start: 0, end: prefix.length }],
        });
      }
    }
  }
  return rows;
};
