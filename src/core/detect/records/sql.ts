import { field } from "../keyContext.ts";
import { addRow, readRow } from "./tables.ts";
import type { Cell, IsField, Records } from "./types.ts";

const LITERAL = /'((?:''|\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|([^\s,'"()[\]{}]+)/dg;

const literals = (source: string, offset: number): Cell[] =>
  Array.from(source.matchAll(LITERAL), (match) => {
    const group = [1, 2, 3].find((candidate) => match[candidate] !== undefined)!;
    return { value: match[group]!, start: offset + match.indices![group]![0] };
  });

/**
 * Rows printed without their column names. The position says nothing, so only
 * shapes that are rare outside contact details count: a long compact number
 * and a date that could be an adult's birthday.
 */
const addUntyped = (records: Records, cells: Cell[]): void => {
  for (const { value, start } of cells) {
    if (/^\+?\d{9,15}$/.test(value)) records.fields.push(field("phone", value, start));
    if (/^(?:19\d\d|200\d|201[0-2])-\d{2}-\d{2}$/.test(value))
      records.fields.push(field("birth_date", value, start));
  }
};

const IDENTIFIER = String.raw`(?:["\x60]?[\w$]+["\x60]?\.)*["\x60]?[\w$]+["\x60]?`;
const INSERT = new RegExp(
  String.raw`\binsert\s+(?:ignore\s+)?into\s+${IDENTIFIER}\s*(?:\(([^()]+)\)\s*)?values\s*`,
  "dgi",
);
const TUPLE = /\(((?:'(?:''|\\.|[^'\\])*'|[^'()]|\([^()]*\))*)\)\s*(,)?\s*/dy;

const inserts = (input: string, records: Records): void => {
  for (const match of input.matchAll(INSERT)) {
    const bodyStart = match.index + match[0].length;
    records.syntax.push({ start: match.index, end: bodyStart });
    const headers = match[1] === undefined ? undefined : readRow(match[1], 0, ",").cells;
    TUPLE.lastIndex = bodyStart;
    let tuple = TUPLE.exec(input);
    while (tuple) {
      const cells = literals(tuple[1]!, tuple.indices![1]![0]);
      if (!headers) addUntyped(records, cells);
      else if (cells.length === headers.length) addRow(records, headers, cells);
      if (!tuple[2]) break;
      tuple = TUPLE.exec(input);
    }
  }
};

const COPY = new RegExp(
  String.raw`\bCOPY\s+${IDENTIFIER}\s*(?:\(([^()]+)\)\s*)?FROM\s+stdin[^\r\n]*\r?\n`,
  "gi",
);

const copies = (input: string, records: Records): void => {
  for (const match of input.matchAll(COPY)) {
    const headers = match[1] === undefined ? undefined : readRow(match[1], 0, ",").cells;
    records.syntax.push({ start: match.index, end: match.index + match[0].length });
    let start = match.index + match[0].length;
    while (start < input.length && !input.startsWith("\\.", start)) {
      const row = readRow(input, start, "\t");
      if (row.cells.length < 2) break;
      if (headers) addRow(records, headers, row.cells);
      else addUntyped(records, row.cells);
      start = row.end + 1;
    }
  }
};

const COLUMN = String.raw`(?<![\p{L}\d_])["\x60]?([\p{L}_][\p{L}\d_]*)["\x60]?(?:::\w+)?\)?`;
const IN_LIST = new RegExp(String.raw`${COLUMN}\s+(?:NOT\s+)?IN\s*\(([^()]*)\)`, "dgiu");
const COMPARISON = new RegExp(
  String.raw`${COLUMN}\s*(?:<>|!=|<=|>=|<|>|\s+(?:NOT\s+)?I?LIKE|\s+BETWEEN)\s*'([^']*)'(?:\s+AND\s+'([^']*)')?`,
  "dgiu",
);

const conditions = (input: string, records: Records): void => {
  for (const match of input.matchAll(IN_LIST)) {
    for (const { value, start } of literals(match[2]!, match.indices![2]![0]))
      records.fields.push(field(match[1]!, value, start));
  }
  for (const match of input.matchAll(COMPARISON)) {
    for (const group of [2, 3]) {
      const position = match.indices![group];
      if (!position) continue;
      const value = match[group]!.replace(/^%+|%+$/g, "");
      if (!value) continue;
      const start = position[0] + match[group]!.indexOf(value);
      records.fields.push(field(match[1]!, value, start));
    }
  }
};

/** `users.phone`, `index_users_on_phone` and `users_phone_key` all name `phone`. */
const indexedColumn = (index: string, isField: IsField): string | undefined => {
  const name = index
    .replaceAll(/["`]/g, "")
    .split(".")
    .at(-1)!
    .replace(/^.*_on_/, "")
    .replace(/^(?:idx|index|ix|uk|uniq|unique)_|_(?:idx|index|ix|uk|uniq|unique|key)$/gi, "");
  const words = name.split("_");
  for (let start = 0; start < words.length; start++) {
    const column = words.slice(start).join("_");
    if (isField(column)) return column;
  }
  return undefined;
};

const PG_KEY =
  /\bKey \((.{1,200}?)\)=\((.{0,400}?)\)(?= (?:already|is|conflicts|violates)|\.?\s*$)/dgm;
const MYSQL_DUPLICATE = /\bDuplicate entry '((?:''|[^'])*)' for key '([^']+)'/dg;
const FAILING_ROW = /\bFailing row contains \(([^\r\n]*)\)/dg;

/** Constraint errors name the column and quote the value that broke it. */
const constraintErrors = (input: string, records: Records, isField: IsField): void => {
  for (const match of input.matchAll(PG_KEY)) {
    const columns = match[1]!
      .split(/,\s*/)
      .map((column) => column.match(/[\p{L}_][\p{L}\d_]*(?=(?:::[\w ]+)?\)*$)/u)?.[0] ?? column);
    const valuesStart = match.indices![2]![0];
    records.syntax.push({ start: match.index, end: valuesStart });
    const values = columns.length === 1 ? [match[2]!] : match[2]!.split(/(?<=, )/);
    if (values.length !== columns.length) {
      addUntyped(records, literals(match[2]!, valuesStart));
      continue;
    }
    let start = valuesStart;
    for (const [index, raw] of values.entries()) {
      const value = raw.replace(/, $/, "");
      if (value) records.fields.push(field(columns[index]!, value, start));
      start += raw.length;
    }
  }
  for (const match of input.matchAll(MYSQL_DUPLICATE)) {
    records.syntax.push({ start: match.indices![2]![0], end: match.indices![2]![1] });
    const column = indexedColumn(match[2]!, isField);
    if (column) records.fields.push(field(column, match[1]!, match.indices![1]![0]));
    else addUntyped(records, literals(match[1]!, match.indices![1]![0]));
  }
  for (const match of input.matchAll(FAILING_ROW))
    addUntyped(records, literals(match[1]!, match.indices![1]![0]));
};

const RAILS_BIND = /\[\s*"([\w.]+)"\s*,\s*"([^"]+)"\s*\]/dg;
const PARAMETER_LIST =
  /\b(?:param(?:eter)?s|binds|bindings|args|arguments)["']?\s*[:=]\s*([[(].*?[\])]|\$1\s*=.*)$/dgim;

const boundParameters = (input: string, records: Records): void => {
  for (const bind of input.matchAll(RAILS_BIND)) {
    const start = bind.indices![2]![0];
    records.syntax.push({ start: bind.index, end: start });
    records.fields.push(field(bind[1]!, bind[2]!, start));
  }
  for (const list of input.matchAll(PARAMETER_LIST))
    addUntyped(records, literals(list[1]!, list.indices![1]![0]));
};

// A classifier may include the comparison operator in a short counter,
// so the resolver's test for bare numbers cannot identify it.
const COUNTER =
  /\bWHERE[ \t]+(?:seq|sequence_no|retry_count|attempts|revision)[ \t]*(?:=|<>|!=|>=?|<=?)[ \t]*\d{1,6}(?=[ \t]*(?:;|\)|$|AND\b|OR\b))/gim;

const TABLE_NAME = /\b(?:FROM|JOIN|UPDATE)\s+"?[\w.]+"?|"[\w.]+"\."[\w.]+"/g;

export const scanSql = (input: string, records: Records, isField: IsField): void => {
  for (const counter of input.matchAll(COUNTER))
    records.syntax.push({ start: counter.index, end: counter.index + counter[0].length });
  for (const table of input.matchAll(TABLE_NAME))
    records.syntax.push({ start: table.index, end: table.index + table[0].length });
  inserts(input, records);
  copies(input, records);
  conditions(input, records);
  constraintErrors(input, records, isField);
  boundParameters(input, records);
};
