import type { CountryPack } from "../../types.ts";
import {
  digitsOf,
  labelledBirthDate,
  labelledId,
  labelledPhone,
  nationalId,
  streetAddress,
  weightedSum,
} from "../shared.ts";

const isBsn = (text: string): boolean => {
  const digits = digitsOf(text);
  return (
    digits.length === 9 &&
    !/^0+$/.test(digits) &&
    weightedSum(digits, [9, 8, 7, 6, 5, 4, 3, 2, -1]) % 11 === 0
  );
};

// One nine-digit number in eleven passes, so a bare one needs its own grouping.
const bsn = nationalId({
  id: "nl-bsn",
  label: "BSN (NL)",
  match: /(?<![\d.-])\d{4}\.\d{2}\.\d{3}(?![\d.-])/g,
  keys: /^(?:bsn|burger_?service_?nummer|sofi_?nummer)$/i,
  validate: isBsn,
});

const labelled = labelledId({
  id: "nl-labelled-id",
  label: "Personal identifier (NL)",
  words: String.raw`\b(?:bsn|burgerservicenummer|paspoort(?:nummer)?|rijbewijs(?:nummer)?|kvk(?:-nummer)?)`,
  value: String.raw`(?=(?:[A-Z.]{0,3}\d){3})[A-Z\d][A-Z\d.]{6,10}[A-Z\d](?![\p{L}\d])`,
});

const address = streetAddress(
  "nl-address",
  "NL",
  /(?<!\p{L})\p{Lu}[\p{L}'’-]{0,40}(?: (?:van |de |der |den )*\p{Lu}[\p{L}'’-]{0,40}){0,3} \d{1,5}(?:[ -]?[A-Za-z\d]{1,3})?,? \d{4} ?[A-Z]{2},? \p{Lu}[\p{L}'’-]{0,40}(?: (?:aan |den |de )*\p{Lu}[\p{L}'’-]{0,40}){0,2}/gu,
);

export const nl: CountryPack = {
  id: "nl",
  label: "Netherlands",
  locale: "nl",
  detectors: [
    bsn,
    labelled,
    labelledBirthDate("nl-birth-date", String.raw`\b(?:geboren(?: op)?|geboortedatum)`),
    labelledPhone(
      "nl-phone",
      String.raw`\b(?:telefoon(?:nummer)?|mobiel(?:e nummer)?|bel(?:len)?)`,
    ),
    address,
  ],
  keyAliases: {
    password: /^wachtwoord$/,
    person: /^(?:voornaam|achternaam|volledige_?naam|naam|tussenvoegsel)$/,
    phone: /^(?:telefoon(?:nummer)?|mobiel(?:nummer)?)$/,
    "birth-date": /^geboorte_?datum$/,
    street: /^straat(?:naam)?$/,
    city: /^(?:woonplaats|plaats|geboorte_?plaats)$/,
    address: /^adres$/,
    org: /^(?:bedrijf(?:snaam)?|werkgever)$/,
    "identity-number": /^(?:huis_?nummer|kvk(?:_?nummer)?)$/,
  },
};
