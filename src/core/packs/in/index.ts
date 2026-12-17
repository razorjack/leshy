import type { CountryPack, StructuralDetector } from "../../types.ts";
import { fakerFor } from "../../generate/faker.ts";
import { reshape } from "../../generate/shape.ts";
import { digitsOf, labelledId, nationalId } from "../shared.ts";

// Verhoeff tables: multiplication in the dihedral group D5, and the
// permutation applied once per position.
const PRODUCT = [
  "0123456789",
  "1234067895",
  "2340178956",
  "3401289567",
  "4012395678",
  "5987604321",
  "6598710432",
  "7659821043",
  "8765932104",
  "9876543210",
];
const PERMUTATION = [
  "0123456789",
  "1576283094",
  "5803796142",
  "8916043527",
  "9453126870",
  "4286573901",
  "2793806415",
  "7046913258",
];

const isAadhaar = (text: string): boolean => {
  const digits = digitsOf(text);
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  const check = Array.from(digits)
    .reverse()
    .reduce((state, digit, position) => {
      const permuted = Number(PERMUTATION[position % 8]![Number(digit)]);
      return Number(PRODUCT[state]![permuted]);
    }, 0);
  return check === 0;
};

const aadhaar = nationalId({
  id: "in-aadhaar",
  label: "Aadhaar (IN)",
  match: /(?<![\d-])[2-9]\d{3}[ -]\d{4}[ -]\d{4}(?![ -]?\d)/g,
  keys: /(?:^|_)(?:aadhaa?r|uidai)(?:_?(?:number|no|id))?$/i,
  validate: isAadhaar,
});

// The fourth letter is the holder type. Fakes use X, which is not one.
const pan: StructuralDetector = {
  id: "in-pan",
  label: "PAN (IN)",
  type: "identifier",
  kind: "structural",
  enabled: true,
  match: /(?<![\p{L}\d])[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z](?![\p{L}\d])/gu,
  keys: /^pan(?:_?(?:number|no|card))?$/i,
  // `pan` is also a card number.
  accepts: (value) => /^[A-Z]{5}\d{4}[A-Z]$/i.test(value),
  generate: (context) => {
    const fake = reshape(fakerFor(context.seed, "en"), context.original);
    return fake.slice(0, 3) + "X" + fake.slice(4);
  },
};

const labelled = labelledId({
  id: "in-labelled-id",
  label: "Personal identifier (IN)",
  words: String.raw`\b(?:aadhaa?r|pan|voter id)(?: card)?`,
  value: String.raw`\d{4}[ -]?\d{4}[ -]?\d{4}(?![ -]?\d)|[A-Z]{3,5}\d{4,7}[A-Z]?(?![\p{L}\d])`,
});

export const india: CountryPack = {
  id: "in",
  label: "India",
  locale: "en",
  detectors: [aadhaar, pan, labelled],
  keyAliases: {
    postcode: /^pin_?code$/,
  },
};
