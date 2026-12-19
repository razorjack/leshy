import type { KeyValue } from "./keyContext.ts";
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
const PROCESS_KIND =
  /(?:adapter|agent|bot|client|collector|connector|consumer|controller|daemon|dispatcher|engine|handler|hook|job|listener|loader|manager|monitor|pipeline|process|processor|publisher|queue|relay|router|runner|scheduler|server|service|stage|task|watcher|worker)/;
const PROCESS = new RegExp(
  `^(?:access|alert|archive|audit|backup|batch|build|cache|cloud|data|deploy|deployment|download|email|event|export|file|import|inbox|local|mail|message|metrics|network|notification|offline|online|payment|pipeline|queue|relay|remote|request|routing|scheduler|search|service|session|storage|sync|task|upload|web|webhook) ${PROCESS_KIND.source}$`,
  "i",
);

// A process name such as "Job Worker" can be a real speaker.
// Require a paired command before treating these subjects as services.
const PAIRED_PROCESS = new RegExp(
  `^(?:api|application|authentication|billing|connection|database|device|document|error|image|index|job|log|media|memory|package|packet|query|report|resource|security|stream|system|token|transaction|workflow) ${PROCESS_KIND.source}$`,
  "i",
);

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

export const isProcessLabel = (value: string) =>
  value.length <= 64 && PROCESS.test(value.replace(/[ \t]+/g, " "));

// Limit process names to service-capable roles. A patient or employee
// field supplies stronger evidence, even for an occupational name.
export const isServiceLabel = (value: string) => isOperationalLabel(value) || isProcessLabel(value);

const ROLE_FIELD =
  /^(?:x[-_])?(?:assignee|reviewer|author|approver|owner|actor|reporter|requester)$/i;

export const isRoleField = (key: string) => ROLE_FIELD.test(key);

export const isRoleLabel = (key: string, value: string) =>
  isRoleField(key) && isServiceLabel(value);

// Match complete field values and quoted call arguments. Do not ignore
// a company just because its name contains an operational phrase.
const LABEL =
  /(?:\b(?:assignee|reviewer|approver|actor|owner|author|sender|recipient|level|status)["']?[ \t]*[:=][ \t]*|[(,][ \t]*(?=["'])|<)(["']?)([a-z][a-z -]{1,62}?)\1(?=[ \t]*(?:[,;>)}\]\r\n]|$)|[ \t]+[\w.-]+=)/dgi;

// Menu captions and settings in dumps and quoted arguments. Require
// both parts of the phrase and a complete value, including when the
// model tags only one word of a label.
const ACTION_VERB =
  /^(?:add|cancel|change|clear|close|copy|create|delete|edit|enable|disable|export|import|load|manage|new|open|refresh|reload|remove|reset|restore|run|save|select|set|show|update|view)$/i;
const ACTION_OBJECT =
  /^(?:account|branch|cache|changes|data|details|document|draft|file|filter|folder|history|layout|logs?|menu|owner|page|preferences|profile|project|record|report|session|settings|tab|task|tests?|theme|user|view|window)$/i;

// Wider command vocabulary requires a labelled control. A phrase like
// "Open Table" can name a company in a customer field or a call argument.
const MENU_VERB =
  /^(?:download|duplicate|expand|filter|find|hide|insert|move|paste|pin|preview|print|rename|replace|sort|sync|upload)$/i;
const MENU_OBJECT =
  /^(?:archive|attachment|column|connection|database|device|directory|form|image|item|link|list|message|options|panel|password|row|search|selection|sheet|table|template|text|workspace)$/i;

const isCommand = (text: string, menu: boolean) => {
  const [verb, object, extra] = text.split(" ", 3);
  if (!verb || !object || extra !== undefined) return false;
  if (!ACTION_VERB.test(verb) && !(menu && MENU_VERB.test(verb))) return false;
  if (ACTION_OBJECT.test(object)) return true;
  if (!menu) return false;
  const singular = object.replace(/s$/i, "");
  return MENU_OBJECT.test(object) || MENU_OBJECT.test(singular) || ACTION_OBJECT.test(singular);
};
const SETTING =
  /^(?:account|admin|application|background|billing|browser|button|cache|connection|current|custom|dark|database|debug|default|destination|disk|display|email|error|file|font|footer|header|home|light|local|login|main|memory|network|page|password|profile|remote|request|scroll|security|server|session|source|storage|system|text|trace|user|window) (?:access|address|branch|color|console|details|directory|file|folder|format|group|health|height|history|icon|layout|level|limit|mode|name|options|page|panel|path|permissions|preferences|profile|properties|screen|session|settings|size|speed|state|status|style|theme|timeout|type|usage|view|width)$/i;
const PAIRED_ACTIONS =
  /^(?:add|allow|copy|cut|enable|expand|export|import|load|open|read|save|show|start|undo|zoom) (?:and|or|-|&) (?:close|collapse|deny|disable|export|hide|import|paste|redo|remove|restore|save|stop|write)$/i;
const MODE =
  /^(?:read only|read write|auto (?:save|refresh|update|reload|sync|login)|(?:offline|online|debug|development|production|safe|test|maintenance|silent) mode|(?:sync|logging|cache|notifications) (?:enabled|disabled))$/i;
const VALUE =
  /(?:^|[\r\n,;:=|[(>→"'])[ \t]*([a-z][a-z &-]{2,62}?)(?=[ \t]*(?:$|[\r\n,;|)\][("'<→]|->))/dgim;

export const isInterfaceLabel = (text: string, menu = false) =>
  isCommand(text, menu) || SETTING.test(text) || PAIRED_ACTIONS.test(text) || MODE.test(text);

const CAPTION =
  /(?<![\w.-])(?:action|button|aria-label|label|caption|command|component|menu|placeholder)(?:[-_](?:name|label|text|item))?["']?[ \t]*[:=][ \t]*(["']?)([a-z][a-z +&-]{1,62}?)\1(?=[ \t]*(?:$|[&;,)}\]\r\n"'\\])|[ \t]+[\w.-]+=)/dgi;

const CONTROL_TEXT =
  /<(action|button|caption|command|label|legend|menu|menuitem|option)(?:\s[^<>]{0,256})?>[ \t]*([a-z][a-z &-]{1,62}?)[ \t]*<\/\1>/dgi;
const CONTROL_TERM =
  /^(?:(?:access|api|private|public|session|cache|encryption|ssh) (?:key|token)|(?:custom|hidden|input|optional|required|text|password|search) (?:box|field)|(?:audio|media|music|video) player|screen reader|(?:file|device|window|session|user|task) manager|(?:network|serial|usb|tcp|udp|open|close) port|(?:new|insert|delete|current|next|previous) line|(?:audio|video|image) (?:format|frame|quality|resolution)|(?:load|network) balancer)$/i;

const NAVIGATION =
  /^(?:(?:advanced|global|quick|saved|recent) (?:search|searches|filters?|files?|projects?|items?)|(?:save|export|download|open|run) as|(?:read|learn|show|load) more|(?:lock|home|full|welcome|start|login) screen|(?:command|color) palette|(?:active|current|open|recent) (?:connections|sessions|tabs|windows))$/i;
const JOB_COMPONENT =
  /^job (?:watcher|listener|handler|controller|runner|scheduler|queue|manager|worker|processor|agent|server|service)$/i;
const SETTINGS_PANEL =
  /^(?:(?:desktop|browser|display|device|system|network|privacy|advanced) (?:settings|options|preferences)|(?:local|remote) (?:desktop|access|admin|administrator)|(?:file|data|image|project|database) (?:export|import)|(?:package|container|image) registry)$/i;
const TECHNICAL_CONTROL =
  /^(?:(?:access|control|resource|security|user|consumer) group|(?:health|connection|system|permission|security) check|(?:connection|network|session|password) reset|(?:customer|data|network|web|system) services?)$/i;
export const isProcessOrComponent = (value: string) => {
  if (value.length > 64) return false;
  const label = value.replace(/[ \t]+/g, " ");
  return PROCESS.test(label) || PAIRED_PROCESS.test(label) || label.match(COMPONENT)?.[0] === label;
};

const isCaption = (value: string) =>
  JOB_COMPONENT.test(value) ||
  SETTINGS_PANEL.test(value) ||
  TECHNICAL_CONTROL.test(value) ||
  isServiceLabel(value) ||
  isInterfaceLabel(value, true) ||
  CONTROL_TERM.test(value) ||
  NAVIGATION.test(value);

// A complete label can also be the trading name of a supplier.
// Placeholders and free-text values are too weak to infer a company.
export const isTradingLabel = (key: string, text: string) => {
  if (text.length > 64 || !/^(?:vendor|supplier|customer)$/i.test(key)) return false;
  const label = text.replace(/[ \t]+/g, " ");
  return (
    isInterfaceLabel(label, true) ||
    isProcessOrComponent(label) ||
    NAVIGATION.test(label) ||
    SETTINGS_PANEL.test(label)
  );
};

export const captionRanges = (input: string): Range[] => {
  const ranges = [];
  for (const pattern of [CAPTION, CONTROL_TEXT]) {
    for (const match of input.matchAll(pattern)) {
      const value = match[2]!.replace(/[ +]+/g, " ");
      if (!isCaption(value)) continue;
      const [start, end] = match.indices![2]!;
      ranges.push({ start, end });
    }
  }
  return ranges;
};

// Parsed fields also cover table columns and markup. A category may
// name a group, so use a narrower vocabulary there.
const CAPTION_KEY = /^(?:button|action|menu|caption|command|label|aria-label|placeholder)$/i;
export const isCaptionKey = (key: string) => CAPTION_KEY.test(key) || /^category$/i.test(key);

export const isTableCaption = (key: string, value: string) => {
  if (value.length > 64 || !isCaptionKey(key)) return false;
  const label = value.replace(/ +/g, " ");
  if (/^category$/i.test(key)) return isCommand(label, true) || JOB_COMPONENT.test(label);
  return isCaption(label);
};

export const operationalRanges = (input: string, fields: KeyValue[]): Range[] => {
  const ranges = captionRanges(input);
  for (const { key, value, valueStart, valueEnd, quoted } of fields) {
    if (!quoted || value.length > 64) continue;
    const label = value.replace(/ +/g, " ");
    const control = /^category$/i.test(key)
      ? isCommand(label, true)
      : CAPTION_KEY.test(key) && isCaption(label);
    if (control) ranges.push({ start: valueStart, end: valueEnd });
  }
  for (const match of input.matchAll(LABEL)) {
    if (!isServiceLabel(match[2]!)) continue;
    const [start, end] = match.indices![2]!;
    ranges.push({ start, end });
  }
  for (const match of input.matchAll(VALUE)) {
    if (!isInterfaceLabel(match[1]!)) continue;
    const [start, end] = match.indices![1]!;
    ranges.push({ start, end });
  }
  return ranges;
};

const ESCAPED_ROLE = /(?:^|[\s{,"])(?:\\+")?([\w-]+)(?:\\+")?[ \t]*[=:][ \t]*\\+"$/;
const MAIL_HEADER = /^(?:Subject|Re|To|Cc|Priority|Date|Message-ID|Reply-To|MIME-Version):[ \t]/im;

const endsAssignment = (suffix: string) => {
  if (/^[.!?]?(?:\r?\n|$)/.test(suffix)) return true;
  const label = /^[ \t]+\(([a-z ]{2,64})\)/i.exec(suffix)?.[1];
  return !!label && isInterfaceLabel(label.replace(/ +/g, " "), true);
};

// Check complete process names in participant positions. A legal suffix,
// mailbox or unrelated field can turn the same words into an identity.
const actorAt = (input: string, span: Range) => {
  const { start, end } = span;
  if (end - start > 64 || !isProcessLabel(input.slice(start, end))) return false;
  const prefix = input.slice(Math.max(0, start - 160), start);
  const suffix = input.slice(end, end + 160);
  if (/(?:^|\n)\[?\d{1,2}:\d\d(?::\d\d)?\]?[ \t]+$/.test(prefix)) return /^:[ \t]/.test(suffix);
  if (/(?:^|\n)(?:From|Sender):[ \t]*$/i.test(prefix))
    return /^(?:\r?\n|$)/.test(suffix) && (MAIL_HEADER.test(prefix) || MAIL_HEADER.test(suffix));
  if (/>[ \t]+$/.test(prefix)) return /^ wrote:[ \t]*(?:\r?\n|$)/.test(suffix);
  if (/\b(?:re)?assigned to[ \t]+$/i.test(prefix)) return endsAssignment(suffix);
  if (/\b(?:recorded|executed|submitted|reviewed|approved|processed) by[ \t]+$/i.test(prefix))
    return /^[ \t]*(?:[;|]|\r?\n|$)/.test(suffix);
  if (
    /\b(?:request|task|ticket|case) (?:was )?(?:routed|forwarded|transferred) to[ \t]+$/i.test(
      prefix,
    )
  )
    return (
      endsAssignment(suffix) || /^ \([^()\r\n]{1,80}\) for (?:review|approval)\b/i.test(suffix)
    );
  const role = ESCAPED_ROLE.exec(prefix)?.[1];
  return !!role && isRoleField(role) && /^\\+"/.test(suffix);
};

// A model may find just one word of a service sender. Require the same
// boundaries as a full match and leave adjacent words outside its span.
export const isProcessActor = (input: string, span: Range) => {
  const { start, end } = span;
  if (end - start > 64) return false;
  const text = input.slice(start, end);
  if (!/^[a-z]{2,20}$/i.test(text)) return actorAt(input, span);
  const left = /\b[a-z]{2,20}[ \t]{1,6}$/i.exec(input.slice(Math.max(0, start - 28), start))?.[0];
  if (left && actorAt(input, { start: start - left.length, end })) return true;
  const right = /^[ \t]{1,6}[a-z]{2,20}\b/i.exec(input.slice(end, end + 28))?.[0];
  return !!right && actorAt(input, { start, end: end + right.length });
};
