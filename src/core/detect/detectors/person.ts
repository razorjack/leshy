import { isDisplayName, isTechnicalLabel } from "../names.ts";
import { isGivenName } from "../../generate/givenNames.ts";
import { isEverydayWord } from "../everydayWords.ts";
import type { SemanticDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const NAME_KEY =
  /(?:^|_)(?:first|last|full|middle|given|family|maiden|display|preferred|legal|billing|shipping|customer|client|contact|recipient|sender|beneficiary|card_?holder|account_?holder|student|patient|employee|passenger|guest|guardian|parent|teacher|doctor|manager)_?names?$|^(?:names?|surname|[fl]name|guardian|teacher)$|(?:^|_)(?:card|account|policy)_?holder$/i;

// These fields hold a login, a team or an id as often as a person.
const ROLE_KEY =
  /(?:^|_)(?:author|actor|assignee|owner|reporter|approver|reviewer|requester|recipient|sender|beneficiary|payee|payer|buyer|seller|signatory|signature|signed_by|patient|student|employee|member|passenger|guest|customer|client|contact(?:_person)?|next_of_kin|emergency_contact|doctor|physician|manager|supervisor|attendee|participant|created_by|updated_by|assigned_to)$/i;

const FULL_NAME = /^\p{Lu}[\p{L}\p{M}'’.-]*(?:[ \u00a0]\p{Lu}[\p{L}\p{M}'’.-]*){1,3}$/u;

const PERSONAL_ROLE =
  /^(?:assignee|recipient|x_actor|x_approver|contact(?:_person)?|patient|employee|signatory|guest|beneficiary|attendee|passenger|physician)$/i;
const PLACEHOLDER =
  /^(?:not (?:available|assigned|specified|applicable|provided|set)|all users|on call|no one|automatic reply|do not reply|round robin)$/i;

const OPERATIONAL_LABEL =
  /^(?:grace +period|(?:build|local|remote|system|automation|deployment|default|release|service|background|test|internal|anonymous|external) +(?:branch|build|pipeline|runner|process|server|user|administrator|client|worker|application|cluster|registry|environment|system|automation|deployment|candidate))$/i;

const acceptsRole = (value: string, key: string) => {
  if (PLACEHOLDER.test(value.replace(/[ \t]+/g, " "))) return false;
  if (/(?:^|_)actor$/i.test(key) && isTechnicalLabel(value)) return false;
  if (OPERATIONAL_LABEL.test(value)) return false;
  if (FULL_NAME.test(value)) return true;
  if (!isDisplayName(value) || isTechnicalLabel(value)) return false;
  if (PERSONAL_ROLE.test(key)) return true;
  const first = value.split(/[ \t]/)[0]!.normalize("NFC");
  return isGivenName(first) && !isEverydayWord(first);
};

export const person: SemanticDetector = {
  id: "person",
  label: "Person name",
  type: "person",
  kind: "semantic",
  enabled: true,
  labels: ["person"],
  keys: new RegExp(`${NAME_KEY.source}|${ROLE_KEY.source}`, "i"),
  accepts: (value, key) => !ROLE_KEY.test(key) || NAME_KEY.test(key) || acceptsRole(value, key),
  generate: generators.person,
};
