import { isInterfaceLabel, isProcessOrComponent } from "./operational.ts";
import type { Range } from "./ranges.ts";

const roleKeys = "actor|author|assignee|owner|approver|reviewer";
const counterKeys = "attempt|count|id|index|seq|retry";
const COUNTER_FIELD = new RegExp(`^(?:${counterKeys})$`, "i");
export const isEventCounter = (key: string, value: string) =>
  COUNTER_FIELD.test(key) && /^\d{1,9}$/.test(value);

const actionKeys = "object|title|summary|description|note|action";
const ACTION_FIELD = new RegExp(`^(?:${actionKeys})$`, "i");
export const isActionField = (key: string) => ACTION_FIELD.test(key);

export const isServiceAction = (actor: string, action: string) =>
  action.length <= 64 &&
  isProcessOrComponent(actor) &&
  isInterfaceLabel(action.replace(/[ \t]+/g, " "), true);

const words = String.raw`([a-z]{2,24}[ \t]{1,6}[a-z]{2,24})`;
const quoted = `"${words}"`;
const key = (names: string) => String.raw`(?:"(?:${names})"|(?:${names}))[ \t]*[:=][ \t]*`;
const separator = String.raw`(?:[ \t]*[,;][ \t]*|[ \t]+)`;

// Only a comma can continue the record on another line. A single
// numeric metadata field may separate the actor from the command.
const fieldBreak = String.raw`(?:[ \t]*,[ \t]*(?:\r?\n[ \t]*)?|[ \t]*;[ \t]*|[ \t]+)`;
const eventBreak = String.raw`${fieldBreak}(?:${key(counterKeys)}\d{1,9}${fieldBreak})?`;

const fields = (left: string, right: string, gap = separator) =>
  new RegExp(
    String.raw`(?:^|[\s{,;])${key(left)}${quoted}${gap}${key(right)}${quoted}(?=$|[\s,;}\]])`,
    "dgi",
  );

const EVENT = fields(roleKeys, actionKeys, eventBreak);
const REVERSE_EVENT = fields(actionKeys, roleKeys, eventBreak);
const CHANGE = fields("previous|before", "next|after");
const PATCH = new RegExp(
  String.raw`^-[ \t]*value:[ \t]*${quoted}[ \t]*\r?\n\+[ \t]*value:[ \t]*${quoted}[ \t]*$`,
  "dgim",
);
const CALL = new RegExp(
  String.raw`\b(?:push|emit|dispatch|notify|store|sendAction)\([ \t]*\[?[ \t]*${quoted}[ \t]*,[ \t]*${quoted}(?=[ \t]*[,\])])`,
  "dgi",
);
const ASSIGNMENT = new RegExp(
  String.raw`\b(?:assigned|routed|forwarded|transferred) to[ \t]+${words}[ \t]+\(${words}\)(?=[.!?]?(?:$|\r?\n)| for (?:review|approval)\b)`,
  "dgi",
);

// Check complete values in the same record. Outside a
// labelled role, a change or an argument list can put the command first.
export const servicePairs = (input: string): Range[] => {
  const ranges: Range[] = [];
  for (const pattern of [EVENT, REVERSE_EVENT, CHANGE, PATCH, CALL, ASSIGNMENT]) {
    for (const match of input.matchAll(pattern)) {
      const first = match[pattern === REVERSE_EVENT ? 2 : 1]!;
      const second = match[pattern === REVERSE_EVENT ? 1 : 2]!;
      const reversible = pattern === CHANGE || pattern === PATCH || pattern === CALL;
      if (!isServiceAction(first, second) && !(reversible && isServiceAction(second, first)))
        continue;
      for (const index of [1, 2]) {
        const [start, end] = match.indices![index]!;
        ranges.push({ start, end });
      }
    }
  }
  return ranges;
};
