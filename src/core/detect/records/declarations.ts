import { field } from "../keyContext.ts";
import type { Records } from "./types.ts";

// A type word is also a possible username or password. Only treat it as
// syntax inside a declaration. Keep the initializer separate.
const ANNOTATION =
  /\b([A-Za-z_]\w{0,95})\??[ \t]*:[ \t]*(&?str|[Ss]tring|number|[Bb]ool(?:ean)?|[Ii]nt|float|ID|Option<(?:String|bool|i32|u32)>|Optional\[(?:str|int|bool|float)\])(?:[!?]|[ \t]*\|[ \t]*(?:null|None))?(?=[ \t]*(?:[,;)}=\r\n]|$|\w+[ \t]*:))/dg;
const BLOCK =
  /\b((?:(?:interface|type|struct|input)[ \t]+\w+[ \t]*(?:=[ \t]*)?|(?:[Aa]rgument of type|Type) ')\{)[^{}]{0,1500}$/;
const PARAMETER = /\b((?:function|def|fn|fun)[ \t]+\w+[ \t]*\()[^()]{0,600}$/;
const VARIABLE = /\b((?:const|let|var|val)[ \t]+(?:mut[ \t]+)?)$/;
const MODEL =
  /(?:^|\n)([+-]?[ \t]*(?:class \w+\((?:pydantic\.)?BaseModel\)|@dataclass\r?\nclass \w+):)[ \t]*(?:\r?\n[ \t][^\r\n]{0,160}){0,12}?\r?\n[ \t]+$/;
const DEFAULT =
  /^[ \t]*=[ \t]*(?:"((?:[^"\\\r\n]|\\.)*)"|'((?:[^'\\\r\n]|\\.)*)'|(\d+)(?=[ \t]*(?:[,;)}\]\r\n]|$)))/d;

const initializer = (records: Records, key: string, input: string, end: number) => {
  const match = DEFAULT.exec(input.slice(end, end + 4096));
  if (!match) return false;
  const group = match.slice(1).findIndex((value) => value !== undefined) + 1;
  const value = match[group]!;
  const start = end + match.indices![group]![0];
  if (value) records.fields.push(field(key, value, start, group !== 3));
  return true;
};

const header = (input: string, start: number) => {
  const offset = Math.max(0, start - 1600);
  const prefix = input.slice(offset, start);
  const match =
    BLOCK.exec(prefix) ?? PARAMETER.exec(prefix) ?? VARIABLE.exec(prefix) ?? MODEL.exec(prefix);
  if (!match) return;
  const position = offset + match.index + match[0].indexOf(match[1]!);
  return { start: position, end: position + match[1]!.length };
};

export const scanDeclarations = (input: string, records: Records) => {
  for (const match of input.matchAll(ANNOTATION)) {
    const start = match.index;
    const end = start + match[0].length;
    const context = header(input, start);
    const assigned = initializer(records, match[1]!, input, end);
    if (!context && !assigned) continue;
    if (context) records.syntax.push(context);
    records.typeStarts.add(match.indices![2]![0]);
    records.syntax.push({ start, end });
  }
};
