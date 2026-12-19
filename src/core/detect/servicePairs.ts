import { isInterfaceLabel, isProcessOrComponent } from "./operational.ts";
import type { Range } from "./ranges.ts";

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

const fields = (left: string, right: string) =>
  new RegExp(
    String.raw`(?:^|[\s{,;])${key(left)}${quoted}${separator}${key(right)}${quoted}(?=$|[\s,;}\]])`,
    "dgi",
  );

const EVENT = fields("actor|author|assignee|owner|approver|reviewer", actionKeys);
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

// Check complete, adjacent values in the same record. Outside a
// labelled role, a change or an argument list can put the command first.
export const servicePairs = (input: string): Range[] => {
  const ranges: Range[] = [];
  for (const pattern of [EVENT, CHANGE, PATCH, CALL, ASSIGNMENT]) {
    for (const match of input.matchAll(pattern)) {
      const first = match[1]!;
      const second = match[2]!;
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
