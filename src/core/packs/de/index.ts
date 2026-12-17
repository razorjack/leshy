import type { CountryPack } from "../../types.ts";
import { address } from "./address.ts";
import { labelledBirthDate, labelledId, labelledPhone } from "../shared.ts";
import { steuerId } from "./steuerId.ts";

const birthDateWords = labelledBirthDate(
  "de-birth-date",
  String.raw`\b(?:geb\.|geboren(?: am)?|geburtsdatum|geburtstag)`,
);

const phoneWords = labelledPhone(
  "de-phone",
  String.raw`\b(?:telefon(?:nummer)?|rufnummer|handy(?:nummer)?|mobilnummer|erreichbar unter)`,
  String.raw`(?:\+49|0049|0)[ ()./-]{0,2}\d(?:[ ()./-]{0,2}\d){6,11}(?!\d)`,
);

const labelledIdentity = labelledId({
  id: "de-labelled-id",
  label: "Personal identifier (DE)",
  words: String.raw`\b(?:personalausweis(?:nummer)?|ausweisnummer|reisepass(?:nummer)?|sozialversicherungsnummer|rentenversicherungsnummer|sv-nummer|krankenversichertennummer|kontonummer|ust-id(?:nr\.?)?)`,
  value: String.raw`(?=(?:[A-Z -]{0,4}\d){4})[A-Z\d]{2,12}(?:[ -](?:[A-Z]|[A-Z\d]*\d[A-Z\d]*)){0,5}(?![\p{L}\d])`,
});

export const de: CountryPack = {
  id: "de",
  label: "Germany",
  locale: "de",
  detectors: [steuerId, labelledIdentity, birthDateWords, phoneWords, address],
  keyAliases: {
    password: /^(?:passwort|kennwort)$/,
    person: /^(?:vorname|nachname|familienname|geburtsname|ansprechpartner|empf[aä]nger)$/,
    phone: /^(?:telefon(?:nummer)?|handy(?:nummer)?|mobil(?:nummer|telefon)?|rufnummer)$/,
    "birth-date": /^(?:geburtsdatum|geburtstag|geb_?datum)$/,
    street: /^stra(?:ß|ss)e$/,
    city: /^(?:ort|stadt|wohnort|geburtsort)$/,
    postcode: /^(?:plz|postleitzahl)$/,
    address: /^(?:adresse|anschrift|lieferadresse|rechnungsadresse)$/,
    org: /^(?:firma|arbeitgeber)$/,
    age: /^alter$/,
    gender: /^geschlecht$/,
    origin: /^(?:nationalit[äa]t|staatsangeh[öo]rigkeit)$/,
    health: /^(?:diagnose|medikamente?)$/,
    income: /^(?:gehalt|einkommen)$/,
    account: /^konto_?nummer$/,
    "identity-number":
      /^(?:hausnummer|personalausweis(?:_?nummer)?|ausweis_?nummer|reisepass(?:_?nummer)?|(?:sozial|renten|kranken)versicherungs_?nummer|ust_?id(?:nr)?)$/,
  },
};
