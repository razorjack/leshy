import type { CountryPack } from "../../types.ts";
import {
  labelledBirthDate,
  labelledId,
  labelledPhone,
  nationalId,
  streetAddress,
} from "../shared.ts";

const CHECK_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

/** DNI, or NIE whose leading X, Y or Z stands for 0, 1 or 2. */
const isDni = (text: string): boolean => {
  const characters = text.replace(/[ .-]/g, "").toUpperCase();
  if (!/^[XYZ\d]\d{7}[A-Z]$/.test(characters)) return false;
  const digits = characters.slice(0, -1).replace(/^[XYZ]/, (letter) => `${"XYZ".indexOf(letter)}`);
  return CHECK_LETTERS[Number(digits) % 23] === characters.at(-1);
};

const dni = nationalId({
  id: "es-dni",
  label: "DNI / NIE (ES)",
  match:
    /(?<![\p{L}\d.-])(?:\d{8}|\d{1,2}\.\d{3}\.\d{3}|[XYZ][ -]?\d{7})[ -]?[A-Z](?![\p{L}\d-])/gu,
  keys: /(?:^|_)(?:dni|nie|nif|documento_?identidad)$/i,
  accepts: (value) => /\d{5}/.test(value.replace(/\./g, "")),
  validate: isDni,
});

const labelled = labelledId({
  id: "es-labelled-id",
  label: "Personal identifier (ES)",
  words: String.raw`\b(?:dni|nie|nif|cif|pasaporte|seguridad social)`,
  value: String.raw`(?=(?:[A-Z -]{0,3}\d){6})[A-Z\d](?:[ /-]?[A-Z\d]){7,12}(?![\p{L}\d])`,
});

const address = streetAddress(
  "es-address",
  "ES",
  /(?<!\p{L})(?:Calle|C\/|Avenida|Avda\.|Av\.|Plaza|Pza\.|Paseo|P\.º|Carrer|Ronda|Camino) ?(?:(?:de|del|la|las|los|el) ){0,3}\p{Lu}[\p{L}'’-]{0,40}(?: (?:(?:de|del|la|las|los|y) ){0,2}\p{Lu}[\p{L}'’-]{0,40}){0,4},? (?:n\.?º ?)?\d{1,4}(?:,? \d{1,2}[ºª](?: ?[A-Z\d]{1,3}(?!\d))?)?(?:,? \d{5} \p{Lu}[\p{L}'’-]{0,40}(?: \p{Lu}[\p{L}'’-]{0,40}){0,3})?/gu,
);

export const es: CountryPack = {
  id: "es",
  label: "Spain",
  locale: "es",
  detectors: [
    dni,
    labelled,
    labelledBirthDate(
      "es-birth-date",
      String.raw`\b(?:nacid[oa](?: el)?|fecha de nacimiento|f\. ?nac\.)`,
    ),
    labelledPhone("es-phone", String.raw`\b(?:tel[ée]fono|m[óo]vil|celular|ll[aá]m(?:ar|ame) al)`),
    address,
  ],
  keyAliases: {
    password: /^(?:contrase(?:ñ|n)a|clave_?(?:de_?)?acceso)$/,
    person: /^(?:nombre(?:_?(?:completo|y_?apellidos))?|(?:primer|segundo)?_?apellidos?)$/,
    phone: /^(?:tel[ée]fono(?:_?(?:m[óo]vil|fijo))?|m[óo]vil)$/,
    "birth-date": /^fecha_?(?:de_?)?nac(?:imiento)?$/,
    street: /^calle$/,
    city: /^(?:ciudad|poblaci[óo]n|municipio|lugar_?(?:de_?)?nacimiento)$/,
    postcode: /^c[óo]digo_?postal$/,
    address: /^(?:direcci[óo]n|domicilio)(?:_?(?:env[íi]o|facturaci[óo]n))?$/,
    org: /^(?:empresa|raz[óo]n_?social)$/,
  },
};
