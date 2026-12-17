import type { CountryPack } from "../../types.ts";
import { organization } from "./organization.ts";
import { nip } from "./nip.ts";
import { address } from "./address.ts";
import { isFakePesel, pesel } from "./pesel.ts";

export const pl: CountryPack = {
  id: "pl",
  label: "Poland",
  locale: "pl",
  detectors: [pesel, nip, address, organization],
  keyAliases: {
    password: /^has[łl]o$/,
    person: /^(?:imi[eę]|nazwisko|imie_i_nazwisko)$/,
    phone: /^(?:telefon|nr_telefonu|kom[oó]rka)$/,
    "birth-date": /^data_urodzenia$/,
    street: /^ulica$/,
    city: /^(?:miasto|miejscowość)$/,
    postcode: /^kod_pocztowy$/,
    address: /^adres$/,
    "identity-number": /^(?:nr_dowodu|nr_domu|nr_lokalu|regon)$/,
  },
  preserve: [
    {
      id: "fake-pesel",
      // Leshy's PESEL fakes carry a 2100s month (41–52): checksum-valid, and
      // nobody alive has one.
      isFake: (text) => /^\d{11}$/.test(text) && isFakePesel(text),
      enabled: true,
    },
  ],
};
