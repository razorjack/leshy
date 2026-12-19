import { isDisplayName } from "../names.ts";
import { isActionField, isEventCounter, isServiceAction } from "../servicePairs.ts";
import { isCaptionKey, isRoleField, isTableCaption } from "../operational.ts";
import { isExplicitCompany } from "../companies.ts";
import { field, isBareLiteral } from "../keyContext.ts";
import type { Cell, IsField, Records } from "./types.ts";

const SEPARATORS = ["\t", "|", ";", ","];
const HEADER_CELL = /^[\p{L}_][\p{L}\p{M}\d_ .()/'-]{0,40}$/u;
const RULE_LINE = /^[\s|:+=-]*$/;
const MAX_QUOTED_CELL = 4000;
/** How many extra or missing separators a row may have and still be read. */
const MAX_SKEW = 3;

interface Row {
  cells: Cell[];
  end: number;
}

const lineEnd = (input: string, start: number): number => {
  const end = input.indexOf("\n", start);
  return end < 0 ? input.length : end;
};

/** The offset after the closing quote, or -1 when the quote never closes. */
const closeQuote = (input: string, open: number): number => {
  const quote = input[open]!;
  const limit = Math.min(input.length, open + MAX_QUOTED_CELL);
  for (let index = open + 1; index < limit; index++) {
    if (input[index] !== quote) continue;
    if (input[index + 1] !== quote) return index + 1;
    index++;
  }
  return -1;
};

const cell = (input: string, start: number, end: number): Cell => {
  const raw = input.slice(start, end);
  const leading = raw.length - raw.trimStart().length;
  const value = raw.trim();
  if (/^(["'])[\s\S]*\1$/.test(value) && value.length > 1)
    return { value: value.slice(1, -1), start: start + leading + 1 };
  return { value, start: start + leading };
};

/** One delimited record. A quoted cell may contain the separator or a newline. */
export const readRow = (input: string, start: number, separator: string): Row => {
  const cells: Cell[] = [];
  let cellStart = start;
  let index = start;
  while (index <= input.length) {
    const char = input[index];
    if ((char === '"' || char === "'") && input.slice(cellStart, index).trim() === "") {
      const closed = closeQuote(input, index);
      if (closed > 0) {
        index = closed;
        continue;
      }
    }
    const endsRecord = char === undefined || char === "\n";
    if (endsRecord || char === separator) {
      cells.push(cell(input, cellStart, index));
      cellStart = index + 1;
    }
    if (endsRecord) break;
    index++;
  }
  if (separator === "|") trimOuterPipes(cells);
  return { cells, end: Math.min(index, input.length) };
};

const trimOuterPipes = (cells: Cell[]): void => {
  if (cells.length > 2 && cells[0]!.value === "" && cells.at(-1)!.value === "") {
    cells.shift();
    cells.pop();
  }
};

/** Columns separated by runs of two or more spaces, as a terminal prints them. */
const readAlignedRow = (input: string, start: number): Row => {
  const end = lineEnd(input, start);
  const cells = Array.from(input.slice(start, end).matchAll(/\S+(?: \S+)*/g), (match) => ({
    value: match[0],
    start: start + match.index,
  }));
  return { cells, end };
};

const addCell = (records: Records, header: Cell, value: Cell): void => {
  if (!header.value || !value.value || isBareLiteral(value.value)) return;
  if (/^(?:\$\d+|\\N)$/.test(value.value)) return;
  records.fields.push(field(header.value, value.value, value.start));
};

const serviceColumns = (records: Records, headers: Cell[], cells: Cell[]) => {
  for (const [index, header] of headers.entries()) {
    if (!isRoleField(header.value)) continue;
    const actor = cells[index]!;
    for (const step of [-1, 1]) {
      let next = index + step;
      if (headers[next] && isEventCounter(headers[next]!.value, cells[next]!.value)) next += step;
      if (!headers[next] || !isActionField(headers[next]!.value)) continue;
      const action = cells[next]!;
      if (!isServiceAction(actor.value, action.value)) continue;
      for (const { start, value } of [actor, action])
        records.captions.push({ start, end: start + value.length });
    }
  }
};

/**
 * Pairs a row with its headers. A row with a stray separator no longer lines
 * up, so every cell is read from both ends: one of the two is right.
 */
export const addRow = (records: Records, headers: Cell[], cells: Cell[]): boolean => {
  const skew = cells.length - headers.length;
  if (!skew) serviceColumns(records, headers, cells);
  if (Math.abs(skew) > MAX_SKEW) return false;
  for (const [index, header] of headers.entries()) {
    const fromLeft = cells[index];
    const fromRight = cells[index + skew];
    if (fromLeft) addCell(records, header, fromLeft);
    if (skew !== 0 && fromRight) addCell(records, header, fromRight);
  }
  return true;
};

const MEASURE = /^(?:qty|quantity|count|total|subtotal|units|price|amount)$/i;
const DESCRIPTION = /^(?:description|detail|item|product|title|label)$/i;

// Only trim a numeric edge cell if the row aligns with its header.
// Splitting a weak prediction on every separator can leave an adjacent
// name unprotected when it loses the support of the stronger company.
const measureCells = (input: string, records: Records, header: Row, row: Row) => {
  const last = row.cells.length - 1;
  if (row.cells.length !== header.cells.length || last < 1) return false;
  let found = false;
  for (const index of [0, last]) {
    if (!MEASURE.test(header.cells[index]!.value)) continue;
    const cell = row.cells[index]!;
    if (!/^\d{1,8}(?:[.,]\d{1,3})?$/.test(cell.value)) continue;
    const adjacent = row.cells[index === 0 ? 1 : last - 1]!;
    if (!isExplicitCompany(adjacent.value)) continue;
    const start = index === 0 ? cell.start : adjacent.start + adjacent.value.length;
    const end = index === 0 ? adjacent.start : cell.start + cell.value.length;
    if (!/^[\d.,;| \t"']+$/.test(input.slice(start, end))) continue;
    records.syntax.push({ start, end });
    found = true;
  }
  return found;
};

export const isHeader = (cells: Cell[], isField: IsField): boolean => {
  const named = cells.filter((column) => column.value !== "");
  return (
    named.length >= 2 &&
    named.every((column) => HEADER_CELL.test(column.value)) &&
    named.some((column) => isField(column.value))
  );
};

const isMeasureHeader = (cells: Cell[]) =>
  cells.some(({ value }) => DESCRIPTION.test(value)) && isHeader(cells, (key) => MEASURE.test(key));

type ReadRow = (input: string, start: number) => Row;

const COUNTER = /^(?:id|seq|index|count|position|order)$/i;
const FLAG = /^(?:active|visible|enabled|disabled|selected)$/i;

// A table of UI controls has no personal header. Check each row
// against the metadata columns so a new table starts a fresh scan.
const captionTable = (headers: Cell[]) =>
  headers.some(({ value }) => isCaptionKey(value)) &&
  headers.some(({ value }) => COUNTER.test(value) || FLAG.test(value)) &&
  headers.every(({ value }) => isCaptionKey(value) || COUNTER.test(value) || FLAG.test(value));

const readCaptions = (input: string, records: Records, header: Row, read: ReadRow) => {
  let end = header.end;
  while (end < input.length) {
    const row = read(input, end + 1);
    if (row.cells.length !== header.cells.length) break;
    const aligned = header.cells.every(({ value: key }, index) => {
      const { value } = row.cells[index]!;
      if (COUNTER.test(key)) return /^\d{1,9}$/.test(value);
      if (FLAG.test(key)) return /^(?:true|false|0|1)$/i.test(value);
      return value.length > 0 && !/[\r\n]/.test(value);
    });
    if (!aligned) break;
    for (const [index, column] of header.cells.entries()) {
      if (!isCaptionKey(column.value)) continue;
      const { value, start } = row.cells[index]!;
      if (isExplicitCompany(value)) records.fields.push(field("company", value, start));
      else if (isTableCaption(column.value, value))
        records.captions.push({ start, end: start + value.length });
    }
    end = row.end;
  }
  return end;
};

// An extra cell on the first row invalidates the table boundary.
// Recover only name-shaped values aligned from either edge. Leave
// the next line available to the outer scanner as a possible header.
const firstRowNames = (records: Records, headers: Cell[], cells: Cell[]) => {
  const skew = cells.length - headers.length;
  if (skew < 1 || skew > MAX_SKEW) return;
  if (!COUNTER.test(headers[0]!.value) || !/^\d{1,9}$/.test(cells[0]!.value)) return;
  for (const [index, header] of headers.entries()) {
    if (
      !/^(?:full[ _-]?name|employee[ _-]?name|patient[ _-]?name|contact[ _-]?name)$/i.test(
        header.value,
      )
    )
      continue;
    for (const position of [index, index + skew]) {
      const cell = cells[position]!;
      if (cell.value.length <= 120 && isDisplayName(cell.value)) addCell(records, header, cell);
    }
  }
};

/** Reads rows below an accepted header; returns where the table ends. */
const readBody = (
  records: Records,
  input: string,
  header: Row,
  options: { read: ReadRow; measureOnly: boolean },
): number => {
  const { read, measureOnly } = options;
  let end = header.end;
  let rows = 0;
  while (end < input.length) {
    const start = end + 1;
    const line = input.slice(start, lineEnd(input, start));
    if (line.trim() === "") break;
    if (RULE_LINE.test(line)) {
      end = start + line.length;
      continue;
    }
    const row = read(input, start);
    if (rows === 0 && row.cells.length !== header.cells.length && read !== readAlignedRow) {
      firstRowNames(records, header.cells, row.cells);
      break;
    }
    // A description/total header alone must not consume a subsequent
    // table with personal columns. Require fresh evidence on each row.
    const measured = measureCells(input, records, header, row);
    if (measureOnly && !measured) break;
    if (row.cells.length < 2 || !addRow(records, header.cells, row.cells)) break;
    rows++;
    end = row.end;
  }
  if (rows > 0) {
    records.syntax.push({ start: header.cells[0]!.start, end: header.end });
    return end;
  }
  return header.end;
};

const headerReaders = (line: string): ReadRow[] => {
  const readers: ReadRow[] = SEPARATORS.filter((separator) => line.includes(separator)).map(
    (separator) => (input, start) => readRow(input, start, separator),
  );
  if (/\S {2,}\S+ {2,}\S/.test(line)) readers.push(readAlignedRow);
  return readers;
};

/** CSV, TSV, psql, MySQL, Markdown and column-aligned tables anywhere in the text. */
const delimitedTables = (input: string, records: Records, isField: IsField): void => {
  let start = 0;
  while (start < input.length) {
    const end = lineEnd(input, start);
    const line = input.slice(start, end);
    let next = end;
    if (line.length < 4000 && /\p{L}/u.test(line)) {
      for (const read of headerReaders(line)) {
        const header = read(input, start);
        if (header.end !== end) continue;
        const measureOnly = !isHeader(header.cells, isField);
        if (measureOnly && captionTable(header.cells)) {
          next = readCaptions(input, records, header, read);
          if (next !== end) break;
          continue;
        }
        if (measureOnly && !isMeasureHeader(header.cells)) continue;
        next = readBody(records, input, header, { read, measureOnly });
        if (next !== end) break;
      }
    }
    start = next + 1;
  }
};

/** psql expanded display: `name | Anna` under a `-[ RECORD 1 ]-` line. */
const expandedRecords = (input: string, records: Records): void => {
  for (const block of input.matchAll(
    /^-\[ RECORD \d+ \][-+]*\r?\n((?:[^\r\n]*\|[^\r\n]*\r?\n?)+)/gm,
  )) {
    const blockStart = block.index + block[0].length - block[1]!.length;
    for (const line of block[1]!.matchAll(/^([\w ]+?) *\| ?([^\r\n]*)/gm)) {
      const value = line[2]!.trim();
      const start = blockStart + line.index + line[0].length - line[2]!.length;
      if (value && !isBareLiteral(value)) records.fields.push(field(line[1]!, value, start));
    }
  }
};

const JSON_SCALAR = String.raw`(?:"(?:[^"\\]|\\.)*"|[^\s,"[\]{}]+)`;
const JSON_ROW = new RegExp(
  String.raw`\s*\[\s*(${JSON_SCALAR}(?:\s*,\s*${JSON_SCALAR})*)\s*\]\s*(,)?`,
  "dy",
);
const JSON_HEADER = /\[\s*("[^"\\]{1,40}"(?:\s*,\s*"[^"\\]{1,40}")+)\s*\]/dg;
const JSON_BODY = /\s*,(?=\s*\[)|\s*,\s*"(?:rows|data|values|records)"\s*:\s*\[/y;

const jsonCells = (source: string, offset: number): Cell[] =>
  Array.from(source.matchAll(new RegExp(JSON_SCALAR, "g")), (match) =>
    cell(source, match.index, match.index + match[0].length),
  ).map((scalar) => ({ value: scalar.value, start: offset + scalar.start }));

/** `[["id","phone"],[42,"…"]]` and `{"columns":[…],"rows":[[…]]}`. */
const jsonTables = (input: string, records: Records, isField: IsField): void => {
  let bodyEnd = 0;
  for (const match of input.matchAll(JSON_HEADER)) {
    if (match.index < bodyEnd) continue;
    const headers = jsonCells(match[1]!, match.indices![1]![0]);
    if (!isHeader(headers, isField)) continue;
    const headerEnd = match.index + match[0].length;
    const isColumnList = /"(?:columns|fields|headers?|attributes)"\s*:\s*$/.test(
      input.slice(Math.max(0, match.index - 40), match.index),
    );
    if (isColumnList) records.syntax.push({ start: match.index, end: headerEnd });

    JSON_BODY.lastIndex = headerEnd;
    const body = JSON_BODY.exec(input);
    if (!body) continue;
    JSON_ROW.lastIndex = headerEnd + body[0].length;
    let row = JSON_ROW.exec(input);
    if (!row) continue;
    // In a list of binds both rows start with keys. Treating the first pair
    // as a header suppresses its value and shifts the key onto later rows.
    if (
      !isColumnList &&
      headers.length === 2 &&
      isField(headers[0]!.value) &&
      /\s/.test(headers[1]!.value) &&
      !isField(headers[1]!.value)
    ) {
      const firstRow = jsonCells(row[1]!, row.indices![1]![0]);
      if (firstRow.length === 2 && isField(firstRow[0]!.value)) continue;
    }
    records.syntax.push({ start: match.index, end: headerEnd });
    while (row) {
      bodyEnd = JSON_ROW.lastIndex;
      addRow(records, headers, jsonCells(row[1]!, row.indices![1]![0]));
      if (!row[2]) break;
      row = JSON_ROW.exec(input);
    }
  }
};

export const scanTables = (input: string, records: Records, isField: IsField): void => {
  delimitedTables(input, records, isField);
  expandedRecords(input, records);
  jsonTables(input, records, isField);
};
