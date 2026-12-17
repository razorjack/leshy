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

const CPF_WEIGHTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Both ids end in two check digits; the second one covers the first. */
const hasCheckDigits = (digits: string, weights: number[]): boolean => {
  const checkDigit = (body: string): number => {
    const remainder = weightedSum(body, weights.slice(-body.length)) % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  const body = digits.slice(0, -2);
  const first = checkDigit(body);
  return digits.slice(-2) === `${first}${checkDigit(body + first)}`;
};

const isCpf = (text: string): boolean => {
  const digits = digitsOf(text);
  return digits.length === 11 && !/^(\d)\1+$/.test(digits) && hasCheckDigits(digits, CPF_WEIGHTS);
};

const isCnpj = (text: string): boolean => {
  const digits = digitsOf(text);
  return digits.length === 14 && !/^(\d)\1+$/.test(digits) && hasCheckDigits(digits, CNPJ_WEIGHTS);
};

const cpf = nationalId({
  id: "br-cpf",
  label: "CPF (BR)",
  match: /(?<![\w.-])(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})(?![\w-])/g,
  keys: /(?:^|_)cpf(?:_?(?:number|numero))?$/i,
  validate: isCpf,
  // One eleven-digit number in a hundred passes.
  heuristic: true,
});

const cnpj = nationalId({
  id: "br-cnpj",
  label: "CNPJ (BR)",
  match: /(?<![\w.-])\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?![\w-])/g,
  keys: /(?:^|_)cnpj(?:_?(?:number|numero))?$/i,
  validate: isCnpj,
});

const labelled = labelledId({
  id: "br-labelled-id",
  label: "Personal identifier (BR)",
  words: String.raw`\b(?:cpf|cnpj|rg|passaporte)`,
  value: String.raw`\d{2,3}\.?\d{3}\.?\d{3}(?:\/?\d{4})?-?[\dX]{1,2}(?![\p{L}\d])`,
});

const address = streetAddress(
  "br-address",
  "BR",
  /(?<!\p{L})(?:Rua|R\.|Avenida|Av\.|Travessa|Alameda|Praça|Rodovia) (?:(?:da|do|das|dos|de) )?\p{Lu}[\p{L}.'’-]{0,40}(?: (?:(?:da|do|das|dos|de|e) )?\p{Lu}[\p{L}'’-]{0,40}){0,4},? (?:n[ºo.]? ?)?\d{1,5}(?:(?:,| -)? \p{Lu}[\p{L}'’-]{0,40}(?: \p{Lu}[\p{L}'’-]{0,40}){0,3}(?:(?:,| -|\/) ?[A-Z]{2}(?!\p{L}))?)?(?:,? \d{5}-\d{3})?/gu,
);

export const br: CountryPack = {
  id: "br",
  label: "Brazil",
  locale: "pt_BR",
  detectors: [
    cpf,
    cnpj,
    labelled,
    labelledBirthDate(
      "br-birth-date",
      String.raw`\b(?:nascid[oa](?: em)?|data de nascimento|nascimento)`,
    ),
    labelledPhone("br-phone", String.raw`\b(?:telefone|celular|ligar para)`),
    address,
  ],
  keyAliases: {
    password: /^senha$/,
    person: /^(?:nome(?:_?(?:completo|da_?m[ãa]e|social))?|sobrenome)$/,
    phone: /^(?:telefone|celular)$/,
    "birth-date": /^(?:data_?(?:de_?)?)?nascimento$/,
    street: /^(?:rua|logradouro)$/,
    city: /^(?:cidade|bairro|munic[íi]pio|naturalidade)$/,
    postcode: /^cep$/,
    address: /^endere[çc]o(?:_?(?:entrega|cobran[çc]a))?$/,
    org: /^(?:empresa|raz[ãa]o_?social|nome_?fantasia)$/,
  },
};
