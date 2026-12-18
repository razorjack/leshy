import {
  AFFILIATION_KEY,
  isAffiliatedBusiness,
  TRADING_PARTY,
  isTradingCompany,
} from "../companies.ts";
import type { SemanticDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const COMPANY_KEY = /company|organi[sz]ation|employer|^(?:school|university)(?:_name)?$/i;

export const org: SemanticDetector = {
  id: "org",
  label: "Organization",
  type: "org",
  kind: "semantic",
  enabled: true,
  labels: ["organization"],
  keys: new RegExp(
    [COMPANY_KEY, TRADING_PARTY, AFFILIATION_KEY].map((key) => key.source).join("|"),
    "i",
  ),
  accepts: (value, key) => {
    if (AFFILIATION_KEY.test(key)) return isAffiliatedBusiness(value, key);
    return !TRADING_PARTY.test(key) || isTradingCompany(value, key);
  },
  generate: generators.org,
};
