import type { CountryPack } from "../../types.ts";
import { organization } from "./organization.ts";
import { nip } from "./nip.ts";
import { address } from "./address.ts";
import {
  bankAccount,
  birthDateWords,
  identityCard,
  labelledIdentity,
  phoneWords,
} from "./identifiers.ts";
import { isFakePesel, pesel } from "./pesel.ts";

export const pl: CountryPack = {
  id: "pl",
  label: "Poland",
  locale: "pl",
  detectors: [
    pesel,
    bankAccount,
    nip,
    identityCard,
    labelledIdentity,
    birthDateWords,
    phoneWords,
    address,
    organization,
  ],
  keyAliases: {
    password: /^has[łl]o$/,
    person:
      /^(?:imi(?:e|ę|ona)|nazwisko(?:_?(?:rodowe|panie[nń]skie))?|imi[eę]_i_nazwisko|adresat|odbiorca|nadawca)$/,
    phone: /^(?:telefon(?:u|_?kom[oó]rkowy)?|(?:nr|numer)_?tel(?:efonu)?|kom[oó]rka|tel_?kom)$/,
    "birth-date": /^(?:data_?ur(?:odzenia)?|urodzon[ya])$/,
    street: /^ulica$/,
    city: /^(?:miasto|miejscowość|miejscowosc|miejsce_?urodzenia)$/,
    postcode: /^kod_?(?:pocztowy)?$/,
    address: /^adres(?:_?(?:zamieszkania|zameldowania|korespondencyjny|dostawy))?$/,
    org: /^(?:firma|nazwa_?firmy|pracodawca)$/,
    age: /^wiek$/,
    gender: /^p[łl]e[ćc]$/,
    origin: /^narodowo[śs][ćc]$/,
    health: /^(?:rozpoznanie|choroby?|leki)$/,
    income: /^(?:pensja|wynagrodzenie|doch[óo]d)$/,
    "identity-number":
      /^(?:(?:nr|numer)_?(?:domu|lokalu|mieszkania|paszportu|legitymacji)|regon|krs|prawo_?jazdy)$/,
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
