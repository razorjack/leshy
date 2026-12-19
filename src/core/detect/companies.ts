import { isInterfaceLabel } from "./operational.ts";
import { locales, LOCALES } from "../generate/locales.ts";

// Short undotted suffixes such as AG and SE are also words in other
// languages. Require their conventional case when used as evidence.
const suffixes = new Set([
  ...locales.flatMap((locale) => LOCALES[locale].orgSuffixes ?? []),
  "GmbH & Co. KG",
  "OHG",
  "UG",
  "GbR",
  "SE",
  "z o.o.",
  "s.c.",
  "SKA",
  "SA",
  "Sp. komandytowa",
  "Sp. p.",
]);
const formLabels = new Set([...suffixes].map((form) => form.toLowerCase().replace(/\.$/, "")));
export const isLegalForm = (value: string) =>
  formLabels.has(value.toLowerCase().replace(/\.$/, ""));

const shortForms = new Set([...suffixes].filter((suffix) => suffix.length <= 2));
const forms = [...suffixes]
  .filter((suffix) => suffix.length > 2)
  .map((suffix) => " " + suffix.toLowerCase().replace(/\.$/, ""));

export const hasLegalForm = (text: string) => {
  if (text.length > 160 || !/^\p{L}[\p{L}\p{M}’'&.,\d \t-]+$/u.test(text)) return false;
  const name = text.replace(/[ \t]+/g, " ").replace(/\.$/, "");
  const last = name.slice(-2);
  if (name.length >= 4 && name.at(-3) === " " && shortForms.has(last)) {
    return !/\d (?:KG|KB)$/.test(name);
  }
  const lower = name.toLowerCase();
  return forms.some((form) => lower.endsWith(form));
};

// Without a party field, country codes, units and bare abbreviations
// such as "SE", "KG" or "Co" provide too little evidence.
const DISTINCT_FORM =
  /[ \t](?:gmbh(?: & co\. kg)?|gbr|ohg|ll[cp]|ltda?\.?|inc\.|corp\.|sarl|sp\. z o\.o\.|s\.r\.o\.|s\.p\.a\.|s\.r\.l\.|s\.a\.r\.l\.|[bn]\.v\.)$/i;

export const tradingName = (text: string) => text.replace(DISTINCT_FORM, "").trimEnd();

export const isExplicitCompany = (text: string) =>
  text.length <= 160 &&
  DISTINCT_FORM.test(text) &&
  hasLegalForm(text) &&
  !isLegalForm(text) &&
  !/\b(?:for|from|by|at|to|with|is|was|the|of|via|für|bei|von|dla|przez)\b/i.test(text);

const PARTNERSHIP =
  /^\p{Lu}[\p{L}\p{M}'’-]+(?:,[ \t]+\p{Lu}[\p{L}\p{M}'’-]+){0,4}[ \t]+(?:and|und|&|i|-)[ \t]+\p{Lu}[\p{L}\p{M}'’-]+$/u;
const GROUP =
  /^(?!(?:User|Security|Access|Admin|Test|Control|Default|Resource|Consumer|Process|Target|Support|Network|Server|Service|Project|Working|Local|Remote|New) )\p{Lu}[\p{L}\p{M}'’-]+ (?:Group|Gruppe)$/u;

// A partnership name can also be a UI label or a comparison. Only use
// this shape when the surrounding structure already identifies a party.
export const isBusinessName = (text: string) =>
  text.length <= 160 && (hasLegalForm(text) || PARTNERSHIP.test(text) || GROUP.test(text));

export const TRADING_PARTY = /^(?:buyer|seller|payee|payer|supplier|vendor)$/i;

const COMPOUND = /^\p{Lu}[\p{Ll}\p{M}’']+-\p{Lu}[\p{Ll}\p{M}’']+$/u;
const TECHNICAL =
  /^(?:Read-Only|Third-Party|On-Call|No-Reply|Not-Available|End-User|Self-Service|In-House|Built-In|Opt-Out)$/;

export const isCompoundCompany = (value: string) => COMPOUND.test(value) && !TECHNICAL.test(value);

export const isTradingCompany = (value: string, key: string) =>
  isBusinessName(value) || (/^(?:buyer|seller)$/i.test(key) && isCompoundCompany(value));

// Two words joined by "and" also describe departments and menu items.
// In an affiliation prefer an explicit list or a family-firm suffix.
const CATEGORY = /^(?:North|East|South|West) - (?:North|East|South|West)$/i;
const PAIRED_LABEL = /^[^,]+ and (?!(?:Sons|Daughters|Partners|Associates|Company|Co)$)/i;

export const isAffiliation = (text: string) =>
  hasLegalForm(text) ||
  ((isBusinessName(text) || isCompoundCompany(text)) &&
    !isInterfaceLabel(text) &&
    !CATEGORY.test(text) &&
    !PAIRED_LABEL.test(text));

// These keys also hold slugs, team names and environment labels.
// A hyphenated word by itself supplies too little evidence here.
export const AFFILIATION_KEY =
  /^(?:x[-_])?(?:tenant|partner|team|reseller|distributor)(?:[-_]?name)?$/i;
export const isAffiliatedBusiness = (text: string, key: string) => {
  if (hasLegalForm(text)) return true;
  if (/team/i.test(key) && !text.includes(",")) return false;
  return !isCompoundCompany(text) && isAffiliation(text);
};
