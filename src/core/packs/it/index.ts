import type { CountryPack } from "../../types.ts";
import {
  labelledBirthDate,
  labelledId,
  labelledPhone,
  nationalId,
  streetAddress,
} from "../shared.ts";

const CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
// Published weights for characters in odd positions, in CHARACTERS order.
const ODD_WEIGHTS = [
  1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8,
  12, 14, 16, 10, 22, 25, 24, 23,
];

const evenWeight = (index: number): number => (index < 10 ? index : index - 10);

const isCodiceFiscale = (text: string): boolean => {
  const characters = text.toUpperCase();
  if (characters.length !== 16) return false;
  const sum = Array.from(characters.slice(0, 15)).reduce((total, character, position) => {
    const index = CHARACTERS.indexOf(character);
    return total + (position % 2 === 0 ? ODD_WEIGHTS[index]! : evenWeight(index));
  }, 0);
  return CHARACTERS[10 + (sum % 26)] === characters[15];
};

// Digits may be replaced by the letters L-V when two people share a code.
const codiceFiscale = nationalId({
  id: "it-codice-fiscale",
  label: "Codice fiscale (IT)",
  match:
    /(?<![\p{L}\d])[A-Z]{6}[\dL-NP-V]{2}[A-EHLMPR-T][\dL-NP-V]{2}[A-Z][\dL-NP-V]{3}[A-Z](?![\p{L}\d])/giu,
  keys: /^(?:codice_?fiscale|cod_?fisc(?:ale)?)$/i,
  validate: isCodiceFiscale,
});

const labelled = labelledId({
  id: "it-labelled-id",
  label: "Personal identifier (IT)",
  words: String.raw`\b(?:codice fiscale|c\.f\.|partita iva|p\. ?iva|carta d'identit[àa]|passaporto|patente)`,
  value: String.raw`(?=(?:[A-Z]{0,6}\d){3})[A-Z\d]{7,16}(?![\p{L}\d])`,
});

const address = streetAddress(
  "it-address",
  "IT",
  /(?<!\p{L})(?:Via|Viale|V\.le|Piazza|P\.zza|Corso|Largo|Vicolo|Strada) (?:(?:del|della|dei|delle|di|d'|dell') ?)?\p{Lu}[\p{L}'’.-]{0,40}(?: (?:(?:del|della|dei|delle|di|e) )?\p{Lu}[\p{L}'’-]{0,40}){0,3},? \d{1,4}(?:\/?[A-Za-z](?!\p{L}))?(?:,? \d{5} \p{Lu}[\p{L}'’-]{0,40}(?: \p{Lu}[\p{L}'’-]{0,40}){0,3}(?: \([A-Z]{2}\))?)?/gu,
);

export const it: CountryPack = {
  id: "it",
  label: "Italy",
  locale: "it",
  detectors: [
    codiceFiscale,
    labelled,
    labelledBirthDate("it-birth-date", String.raw`\b(?:nat[oa](?: il)?|data di nascita)`),
    labelledPhone("it-phone", String.raw`\b(?:telefono|cellulare|cell\.|chiamare(?: il)?)`),
    address,
  ],
  keyAliases: {
    person: /^(?:nome(?:_?(?:completo|e_?cognome))?|cognome|nominativo)$/,
    phone: /^(?:telefono|cellulare)$/,
    "birth-date": /^data_?(?:di_?)?nascita$/,
    city: /^(?:citt[àa]|comune|luogo_?(?:di_?)?nascita)$/,
    postcode: /^codice_?postale$/,
    address: /^(?:indirizzo|residenza)$/,
    org: /^(?:azienda|ragione_?sociale)$/,
    "identity-number": /^(?:partita_?iva|p_?iva)$/,
  },
};
