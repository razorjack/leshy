import { TRADING_PARTY, isTradingCompany } from "../companies.ts";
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
  keys: new RegExp(COMPANY_KEY.source + "|" + TRADING_PARTY.source, "i"),
  accepts: (value, key) => !TRADING_PARTY.test(key) || isTradingCompany(value, key),
  generate: generators.org,
};
