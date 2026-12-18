import { fieldsFor } from "../benchmark/corpus.ts";
import type { Case } from "../climb/data.ts";

const size = 1024;
const streets = [
  "Peña",
  "Cañón",
  "Ángel",
  "Rosé",
  "Café",
  "Vía",
  "Muñoz",
  "Niño",
  "César",
  "José",
  "López",
  "Río",
  "Pérez",
  "León",
  "García",
  "Márquez",
];
const cities = [
  "Cedar Park",
  "Bayview",
  "South Hollow",
  "Alder Ridge",
  "Vista Falls",
  "Silver Oaks",
  "Lake Field",
  "Pine City",
];
const suffixes = ["Road", "Lane", "Street", "Court", "Drive", "Way", "Avenue", "Circle"];

const postalExamples = (locale: "pl" | "de" | "us") => {
  const values = new Set<string>();
  let seed = locale === "de" ? 1040000 : 1140000;
  // The US generator rarely produces combining characters. Include
  // a separate constructed set with an accented street and ASCII city.
  if (locale === "us") {
    for (const street of streets)
      for (const city of cities)
        for (const suffix of suffixes) {
          const n = values.size;
          values.add(120 + n + " " + street + " " + suffix + ", " + city + ", CA " + (94000 + n));
        }
    return values;
  }
  const limit = seed + size * 20;
  while (values.size < size) {
    if (seed >= limit) throw new Error("Too few decomposable addresses in " + locale);
    const value = fieldsFor(locale, seed++).address.normalize("NFC");
    if (value.normalize("NFD") !== value) values.add(value);
  }
  return values;
};

export function* addressPairs(): Generator<[Case, Case], void> {
  let index = 0;
  for (const locale of ["de", "pl", "us"] as const) {
    for (const address of postalExamples(locale)) {
      for (const syntax of ["bare", "keyed"]) {
        const format = locale + "/" + syntax;
        const id = "canonical/" + format + "/" + index++;
        const prefix = syntax === "bare" ? "📦 " : '{"address":"';
        const suffix = syntax === "bare" ? "" : '","ok":true}';
        const render = (value: string): Case => ({
          id,
          format,
          input: prefix + value + suffix,
          gold: [{ type: "address", start: prefix.length, end: prefix.length + value.length }],
        });
        yield [render(address), render(address.normalize("NFD"))];
      }
    }
  }
}
