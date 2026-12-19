import { field } from "../keyContext.ts";
import type { Records } from "./types.ts";

// A type word is also a possible username or password. Only treat it as
// syntax inside a declaration. Keep the initializer separate.
const ANNOTATION =
  /\b([A-Za-z_]\w{0,95})\??[ \t]*:[ \t]*(&?str|[Ss]tring|number|[Bb]ool(?:ean)?|[Ii]nt|float|ID|Option<(?:String|bool|i32|u32)>|Optional\[(?:str|int|bool|float)\])(?:[!?]|[ \t]*\|[ \t]*(?:null|None))?(?=[ \t]*(?:[,;)}=\r\n]|$)|[ \t]+\w+[ \t]*:)/dg;
const BLOCK =
  /\b((?:(?:interface|type|struct|input)[ \t]+\w+[ \t]*(?:=[ \t]*)?|(?:[Aa]rgument of type|Type) ')\{)[^{}]{0,1500}$/;
const PARAMETER = /\b((?:function|def|fn|fun)[ \t]+\w+[ \t]*\()[^()]{0,600}$/;
const VARIABLE = /\b((?:const|let|var|val)[ \t]+(?:mut[ \t]+)?)$/;
const MODEL =
  /(?:^|\n)([+-]?[ \t]*(?:class \w+\((?:pydantic\.)?BaseModel\)|@dataclass\r?\nclass \w+):)[ \t]*(?:\r?\n[ \t][^\r\n]{0,160}){0,12}?\r?\n[ \t]+$/;
const DEFAULT =
  /^[ \t]*(?:=|\()[ \t]*(?:"((?:[^"\\\r\n]|\\.)*)"|'((?:[^'\\\r\n]|\\.)*)'|(\d+)(?=[ \t]*(?:[,;)}\]\r\n]|$)))/d;

const initializer = (records: Records, key: string, input: string, end: number) => {
  const match = DEFAULT.exec(input.slice(end, end + 4096));
  if (!match) return false;
  const group = match.slice(1).findIndex((value) => value !== undefined) + 1;
  const value = match[group]!;
  const start = end + match.indices![group]![0];
  if (value) records.fields.push(field(key, value, start, group !== 3));
  return true;
};

const MESSAGE = /\b(message[ \t]+\w+[ \t]*\{)[^{}]{0,1500}$/;
const PROTO_FIELD =
  /\b(?:string|bytes|bool|(?:s?fixed|s?int|uint)(?:32|64))\s+(\w+)[ \t]*=[ \t]*([1-9]\d{0,8})(?:(?<initializer>[ \t]*\[[ \t]*default)(?=[ \t]*=)|(?=[ \t]*;))/dg;
const ORM =
  /(?:^|\n)([+-]?[ \t]*class \w+\((?:\w+\.)?(?:Base|Model)\):)[ \t]*(?:\r?\n[ \t][^\r\n]{0,160}){0,12}?\r?\n[ \t]+$/;
const COLUMN =
  /\b(\w+)[ \t]*=[ \t]*((?:Column|mapped_column)\([ \t]*(?:String(?:\(\d{1,5}\))?|Integer|Boolean|Text)(?:,[ \t]*(?:nullable|unique|index)=(?:True|False))*)(?:(?<initializer>,[ \t]*default)(?=[ \t]*=)|[ \t]*\)(?=[ \t]*(?:$|[#\r\n])))/dg;
const VALIDATOR = /\b(z\.object\(\s*\{)[^{}]{0,1500}$/;
const PROPERTY =
  /\b(\w+)[ \t]*:[ \t]*(z\.(?:string|number|boolean|date)\(\)(?:\.(?:email|optional|nullable|nullish|trim|int|uuid)\(\))*)(?:(?<initializer>\.default)(?=\()|(?=\s*[,}]))/dg;

const TYPED = [BLOCK, PARAMETER, VARIABLE, MODEL];
const header = (input: string, start: number, patterns: RegExp[]) => {
  const offset = Math.max(0, start - 1600);
  const prefix = input.slice(offset, start);
  for (const pattern of patterns) {
    const match = pattern.exec(prefix);
    if (!match) continue;
    const position = offset + match.index + match[0].indexOf(match[1]!);
    return { start: position, end: position + match[1]!.length };
  }
};

const schemaFields = (input: string, records: Records, pattern: RegExp, container: RegExp) => {
  for (const match of input.matchAll(pattern)) {
    const start = match.index;
    const context = header(input, start, [container]);
    if (!context) continue;
    const end = start + match[0].length;
    // A default belongs to the declared field, not to the key "default".
    if (match.groups?.initializer && !initializer(records, match[1]!, input, end)) continue;
    records.syntax.push(context, { start, end });
    records.syntaxStarts.add(match.indices![2]![0]);
  }
};

export const scanDeclarations = (input: string, records: Records) => {
  if (input.includes("message")) schemaFields(input, records, PROTO_FIELD, MESSAGE);
  if (input.includes("class")) schemaFields(input, records, COLUMN, ORM);
  if (input.includes("z.object(")) schemaFields(input, records, PROPERTY, VALIDATOR);
  for (const match of input.matchAll(ANNOTATION)) {
    const start = match.index;
    const end = start + match[0].length;
    const context = header(input, start, TYPED);
    const assigned = initializer(records, match[1]!, input, end);
    if (!context && !assigned) continue;
    if (context) records.syntax.push(context);
    records.syntaxStarts.add(match.indices![2]![0]);
    records.syntax.push({ start, end });
  }
};
