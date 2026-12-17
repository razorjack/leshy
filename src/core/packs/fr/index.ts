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

/** The key is 97 minus the number modulo 97; Corsica counts as 19 and 18. */
const isNir = (text: string): boolean => {
  const characters = text.replace(/\s/g, "");
  const digits = characters.replace("2A", "19").replace("2B", "18");
  if (!/^[12]\d{14}$/.test(digits)) return false;
  return 97 - (Number(digits.slice(0, 13)) % 97) === Number(digits.slice(13));
};

const nir = nationalId({
  id: "fr-nir",
  label: "Social security number (FR)",
  match: /(?<![\w-])[12] ?\d{2} ?\d{2} ?(?:\d{2}|2[AB]) ?\d{3} ?\d{3} ?\d{2}(?![\w-])/g,
  keys: /^(?:nir|(?:numero_?(?:de_?)?)?secu(?:rite_?sociale)?|num(?:ero)?_?ss)$/i,
  validate: isNir,
});

const siret = nationalId({
  id: "fr-siret",
  label: "Company number (FR)",
  match: /(?<![\w-])\d{3} \d{3} \d{3} \d{5}(?![\w-])/g,
  keys: /^sire[nt]$/i,
  validate: (text) => luhn(digitsOf(text)),
  heuristic: true,
});

const labelled = labelledId({
  id: "fr-labelled-id",
  label: "Personal identifier (FR)",
  words: String.raw`\b(?:s[ée]curit[ée] sociale|num[ée]ro (?:de )?s[ée]cu|siret|siren|nir|passeport|carte d'identit[ée])(?: n°)?`,
  value: String.raw`(?=(?:[A-Z -]{0,3}\d){6})[A-Z\d](?:[ -]?[A-Z\d]){7,14}(?![\p{L}\d])`,
});

const address = streetAddress(
  "fr-address",
  "FR",
  /(?<![\p{L}\d])\d{1,4}(?: ?(?:bis|ter))?,? (?:rue|avenue|av\.|boulevard|bd|place|chemin|all[ée]e|impasse|quai|cours|route) (?:(?:de|du|des|la|le|les|l'|d')[ ]?){0,3}\p{L}[\p{L}'’-]{0,40}(?: \p{Lu}[\p{L}'’-]{0,40}){0,4}(?:,? \d{5} \p{Lu}[\p{L}'’-]{0,40}(?: \p{Lu}[\p{L}'’-]{0,40}){0,3})?/giu,
);

export const fr: CountryPack = {
  id: "fr",
  label: "France",
  locale: "fr",
  detectors: [
    nir,
    siret,
    labelled,
    labelledBirthDate("fr-birth-date", String.raw`\b(?:née?(?:\(e\))? le|date de naissance)`),
    labelledPhone("fr-phone", String.raw`\b(?:t[ée]l[ée]phone|portable|joignable au)`),
    address,
  ],
  keyAliases: {
    password: /^mot_?de_?passe$/,
    person: /^(?:nom(?:_?(?:complet|de_?famille|de_?jeune_?fille))?|pr[ée]noms?)$/,
    phone: /^(?:t[ée]l[ée]phone(?:_?(?:portable|mobile|fixe))?|portable)$/,
    "birth-date": /^(?:date_?(?:de_?)?naissance|n[ée]e?_?le)$/,
    street: /^rue$/,
    city: /^(?:ville|commune|lieu_?(?:de_?)?naissance)$/,
    postcode: /^code_?postal$/,
    address: /^adresse(?:_?(?:postale|livraison|facturation))?$/,
    org: /^(?:soci[ée]t[ée]|entreprise|raison_?sociale|employeur)$/,
  },
};
