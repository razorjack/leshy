import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

// The German counterpart of the Polish net: a compound street name ending in a
// recognisable suffix, a house number, optionally `, PLZ Stadt`. Suffixes that
// are also English word endings (ring, damm) are left out — a capitalised word
// ending in "ring" followed by a number is too easy to hit by accident.
export const address: StructuralDetector = {
  id: "de-address",
  label: "Address (DE)",
  type: "address",
  kind: "structural",
  enabled: true,
  match:
    /(?<!\p{L})(?:(?:(?:In der|An der|Auf dem|Am) )?\p{Lu}[\p{L}-]*(?: \p{Lu}[\p{L}-]*)?\.? \d{1,4}[a-zA-Z]?,?\s+\d{5} \p{Lu}[\p{L}-]*(?: (?:am |an der )?\p{Lu}[\p{L}-]*){0,3}|\p{Lu}[\p{L}-]* ?(?:[Ss]tra(?:ß|ss)e|[Ss]tr\.|[Ww]eg|[Aa]llee|[Pp]latz|[Gg]asse) \d{1,4}[a-zA-Z]?)/gu,
  generate: generators.address,
};
