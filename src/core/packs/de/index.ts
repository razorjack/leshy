import type { CountryPack } from "../../types.ts";
import { address } from "./address.ts";
import { steuerId } from "./steuerId.ts";

export const de: CountryPack = {
  id: "de",
  label: "Germany",
  locale: "de",
  detectors: [steuerId, address],
  keyAliases: {
    password: /^(?:passwort|kennwort)$/,
    person: /^(?:vorname|nachname|familienname)$/,
    phone: /^(?:telefon|telefonnummer|handy|mobilnummer)$/,
    "birth-date": /^geburtsdatum$/,
    street: /^stra(?:ß|ss)e$/,
    city: /^(?:ort|stadt)$/,
    postcode: /^(?:plz|postleitzahl)$/,
    address: /^adresse$/,
    "identity-number": /^hausnummer$/,
  },
};
