import type { CountryPack } from "../../types.ts";
import {
  digitsOf,
  labelledBirthDate,
  labelledId,
  labelledPhone,
  luhn,
  nationalId,
  streetAddress,
} from "../shared.ts";

/** Birth date and serial; coordination numbers add 60 to the day. */
const isPersonnummer = (text: string): boolean => {
  const digits = digitsOf(text).slice(-10);
  const month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(4, 6)) % 60;
  return digits.length === 10 && month >= 1 && month <= 12 && day >= 1 && day <= 31 && luhn(digits);
};

const personnummer = nationalId({
  id: "se-personnummer",
  label: "Personnummer (SE)",
  match: /(?<![\w.+-])(?:(?:19|20)\d{2}|\d{2})\d{4}[-+]\d{4}(?![\w-])/g,
  keys: /^(?:personnummer|person_?nr|samordningsnummer)$/i,
  validate: isPersonnummer,
});

const labelled = labelledId({
  id: "se-labelled-id",
  label: "Personal identifier (SE)",
  words: String.raw`\b(?:personnummer|samordningsnummer|organisationsnummer|org\.?nr)`,
  value: String.raw`(?:\d{2})?\d{6}[-+ ]?\d{4}(?!\d)`,
});

const address = streetAddress(
  "se-address",
  "SE",
  /(?<!\p{L})\p{Lu}[\p{L}]*(?:gatan|vägen|gränd|torget|stigen|allén) \d{1,4}(?: ?[A-Z](?!\p{L}))?(?:,? \d{3} ?\d{2} \p{Lu}\p{L}*(?: \p{Lu}\p{L}*)?)?/gu,
);

export const se: CountryPack = {
  id: "se",
  label: "Sweden",
  locale: "sv",
  detectors: [
    personnummer,
    labelled,
    labelledBirthDate("se-birth-date", String.raw`\b(?:född(?: den)?|födelsedatum)`),
    labelledPhone("se-phone", String.raw`\b(?:telefon(?:nummer)?|mobil(?:nummer)?|ring)`),
    address,
  ],
  keyAliases: {
    password: /^l[öo]senord$/,
    person: /^(?:f[öo]rnamn|efternamn|namn)$/,
    phone: /^(?:telefonnummer|mobilnummer)$/,
    "birth-date": /^f[öo]delsedatum$/,
    street: /^gatu?_?(?:adress)?$/,
    city: /^(?:postort|stad)$/,
    postcode: /^post_?nummer$/,
    address: /^adress$/,
    org: /^(?:f[öo]retag|arbetsgivare)$/,
  },
};
