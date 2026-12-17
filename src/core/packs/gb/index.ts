import type { CountryPack, StructuralDetector } from "../../types.ts";
import { fakerFor } from "../../generate/faker.ts";
import { reshape } from "../../generate/shape.ts";
import { digitsOf, labelledId, nationalId, streetAddress, weightedSum } from "../shared.ts";

// Prefix "QQ" is never issued, so it is Leshy's own National Insurance range.
const FAKE_NINO = /^QQ ?\d{2} ?\d{2} ?\d{2} ?[A-D]$/i;

const nino: StructuralDetector = {
  id: "gb-nino",
  label: "National Insurance number (UK)",
  type: "identifier",
  kind: "structural",
  enabled: true,
  match: /(?<![\p{L}\d])[A-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D](?![\p{L}\d])/gu,
  keys: /(?:^|_)(?:nino|ni_?(?:number|no)|national_?insurance(?:_?(?:number|no))?)$/i,
  validate: (text) => /^(?!BG|GB|NK|KN|TN|NT|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]/.test(text),
  // Only the prefix is checked, and part numbers share this shape.
  heuristic: true,
  generate: (context) =>
    "QQ" + reshape(fakerFor(context.seed, "en"), context.original.slice(2, -1)) + "C",
};

const isNhsNumber = (text: string): boolean => {
  const digits = digitsOf(text);
  if (digits.length !== 10) return false;
  const check = 11 - (weightedSum(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2]) % 11);
  return check % 11 === Number(digits[9]) && check !== 10;
};

const nhsNumber = nationalId({
  id: "gb-nhs",
  label: "NHS number (UK)",
  match: /(?<![\d-])\d{3}[ -]\d{3}[ -]\d{4}(?![\d-])/g,
  keys: /(?:^|_)nhs(?:_?(?:number|no|id))?$/i,
  validate: isNhsNumber,
  heuristic: true,
});

const labelled = labelledId({
  id: "gb-labelled-id",
  label: "Personal identifier (UK)",
  words: String.raw`\b(?:nhs|utr|sort code|nino|ni)`,
  value: String.raw`\d{2}-\d{2}-\d{2}(?![\d-])|\d{3} ?\d{3} ?\d{4}(?!\d)|[A-Z]{2} ?(?:\d{2} ?){3}[A-D](?![\p{L}\d])`,
});

// The last two letters are never C, I, K, M, O or V, so fakes use those.
const POSTCODE = String.raw`(?:GIR 0AA|[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]? \d[ABD-HJLNP-UW-Z]{2})`;

const postcode: StructuralDetector = {
  id: "gb-postcode",
  label: "Postcode (UK)",
  type: "postcode",
  kind: "structural",
  enabled: true,
  match: new RegExp(String.raw`(?<![\p{L}\d-])${POSTCODE}(?![\p{L}\d-])`, "gu"),
  generate: (context) => {
    const faker = fakerFor(context.seed, "en");
    const unit = faker.helpers.arrayElements(["C", "I", "K", "M", "O", "V"], 2).join("");
    return reshape(faker, context.original.slice(0, -2)) + unit;
  },
};

const address = streetAddress(
  "gb-address",
  "UK",
  new RegExp(
    String.raw`(?<![\p{L}\d])(?:(?:Flat|Unit|Apartment) \w{1,5},? )?\d{1,5}[A-Za-z]? (?:\p{Lu}[\p{L}'’-]{0,40} ){1,4}(?:Road|Street|Lane|Avenue|Drive|Close|Way|Place|Crescent|Gardens|Terrace|Court|Square|Hill|Row|Mews|Grove),? (?:\p{Lu}[\p{L}'’-]{0,40},? ){1,4}${POSTCODE}(?![\p{L}\d])`,
    "gu",
  ),
);

export const gb: CountryPack = {
  id: "gb",
  label: "United Kingdom",
  locale: "en_GB",
  detectors: [address, nino, nhsNumber, labelled, postcode],
  keyAliases: {
    "identity-number": /^(?:sort_?code|utr|unique_?taxpayer_?reference)$/,
  },
  preserve: [{ id: "fake-nino", isFake: (text) => FAKE_NINO.test(text), enabled: true }],
};
