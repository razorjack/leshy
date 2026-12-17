import type { CountryPack, StructuralDetector } from "../../types.ts";
import { fakerFor } from "../../generate/faker.ts";
import { reshape } from "../../generate/shape.ts";
import { digitsOf, labelledId, luhn, nationalId } from "../shared.ts";

const NINE_DIGITS = String.raw`\d{3}[ -]?\d{3}[ -]?\d{3}`;

const sin = nationalId({
  id: "ca-sin",
  label: "Social Insurance Number (CA)",
  match: /(?<![\d-])\d{3}[ -]\d{3}[ -]\d{3}(?![\d-])/g,
  keys: /^(?:sin(?:_?(?:number|no))?|social_?insurance(?:_?(?:number|no))?)$/i,
  // `sin` is also a trigonometric function.
  accepts: (value) => new RegExp(`^${NINE_DIGITS}$`).test(value),
  validate: (text) => luhn(digitsOf(text)),
  heuristic: true,
});

const labelled = labelledId({
  id: "ca-labelled-id",
  label: "Personal identifier (CA)",
  words: String.raw`\b(?:sin|social insurance)`,
  value: String.raw`${NINE_DIGITS}(?![\d.])`,
});

const postcode: StructuralDetector = {
  id: "ca-postcode",
  label: "Postal code (CA)",
  type: "postcode",
  kind: "structural",
  enabled: true,
  match:
    /(?<![\p{L}\d-])[ABCEGHJ-NPR-TVXY]\d[ABCEGHJ-NPR-TV-Z] \d[ABCEGHJ-NPR-TV-Z]\d(?![\p{L}\d-])/gu,
  generate: (context) => {
    const faker = fakerFor(context.seed, "en");
    // No Canadian region starts with W or Z.
    return faker.helpers.arrayElement(["W", "Z"]) + reshape(faker, context.original.slice(1));
  },
};

export const ca: CountryPack = {
  id: "ca",
  label: "Canada",
  locale: "en",
  detectors: [sin, labelled, postcode],
};
