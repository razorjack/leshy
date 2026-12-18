import type { Range } from "./ranges.ts";

export const COMPONENT =
  /\b(?:application|background|build|cache|cluster|connection|database|debug|deployment|event|feature|file|http|job|message|network|process|query|request|resource|service|session|storage|system|traffic|access|audit|auth|error|memory|queue|task|thread|worker) (?:agent|broker|buffer|cache|client|config|console|controller|daemon|dispatcher|engine|filter|flag|gateway|handler|history|index|listener|loader|log|logger|manager|monitor|panel|pool|processor|queue|report|router|runner|scheduler|server|service|settings|status|store|task|toggle|tracker|viewer|worker)\b/gi;
const PLACEHOLDER =
  /^(?:not (?:available|assigned|specified|applicable|provided|set)|all users|on call|no one|automatic reply|do not reply|round robin)$/i;

const OPERATIONAL_LABEL =
  /^(?:grace +period|(?:build|local|remote|system|automation|deployment|default|release|service|background|test|internal|anonymous|external) +(?:branch|build|pipeline|runner|process|server|user|administrator|client|worker|application|cluster|registry|environment|system|automation|deployment|candidate))$/i;

// Both words must identify a system role or process. A surname such
// as Branch or Walker carries no evidence of a technical label by itself.
const ROLE =
  /^(?:customer|technical|client|support|security|release|operations|engineering|help|service|billing|system|incident|build|sales|site|migration|deployment|automated|continuous|product|project|account|test) (?:manager|operator|owner|success|support|engineer|reliability|integration|review|response|account|agent|team|administrator|department|desk|center|bot|automation|lead|admin)$/i;
const UNASSIGNED =
  /^(?:unassigned|(?:all|no) (?:users|members|contributors|reviewers?|authors?|owners?|approvers?|assignees?))$/i;
const STATUS =
  /^(?:access|connection|permission|authentication|job|server|network|service|request|operation|database|file) (?:denied|refused|failure|error|timeout|unavailable|pending|failed|rejected|expired|missing|status)$/i;

export const isOperationalLabel = (value: string) => {
  if (value.length > 64) return false;
  const text = value.replace(/[ \t]+/g, " ");
  return (
    PLACEHOLDER.test(text) ||
    UNASSIGNED.test(text) ||
    OPERATIONAL_LABEL.test(text) ||
    ROLE.test(text) ||
    STATUS.test(text) ||
    text.match(COMPONENT)?.[0] === text
  );
};

const ROLE_FIELD =
  /^(?:x[-_])?(?:assignee|reviewer|author|approver|owner|actor|reporter|requester)$/i;

export const isRoleLabel = (key: string, value: string) =>
  ROLE_FIELD.test(key) && isOperationalLabel(value);

// Match complete field values and quoted call arguments. Do not ignore
// a company just because its name contains an operational phrase.
const LABEL =
  /(?:\b(?:assignee|reviewer|approver|actor|owner|author|sender|recipient|level|status)["']?[ \t]*[:=][ \t]*|[(,][ \t]*(?=["'])|<)(["']?)([a-z][a-z -]{1,62}?)\1(?=[ \t]*(?:[,;>)}\]\r\n]|$)|[ \t]+[\w.-]+=)/dgi;

export const operationalRanges = (input: string): Range[] => {
  const ranges = [];
  for (const match of input.matchAll(LABEL)) {
    if (!isOperationalLabel(match[2]!)) continue;
    const [start, end] = match.indices![2]!;
    ranges.push({ start, end });
  }
  return ranges;
};
