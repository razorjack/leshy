import { printedStyle } from "../terminalStyle.ts";
import { addRow, isHeader } from "./tables.ts";
import type { Cell, Records, IsField } from "./types.ts";

// Console output may be copied directly, serialized as JSON or printed
// by util.inspect. Strip only style wrappers at the edges of a cell.
const prefix = new RegExp("^" + printedStyle);
const suffix = new RegExp(printedStyle + "$");

const cell = (raw: string, start: number): Cell => {
  const trimmed = raw.trim();
  const left = trimmed.match(prefix)?.[0].length ?? 0;
  const value = trimmed.slice(left).replace(suffix, "");
  const position = start + raw.indexOf(trimmed) + left;
  const quote = value.startsWith('\\"') ? '\\"' : value[0];
  if (
    !quote ||
    !['"', "'", "`", '\\"'].includes(quote) ||
    value.length < 2 * quote.length ||
    !value.endsWith(quote)
  )
    return { value, start: position };
  return { value: value.slice(quote.length, -quote.length), start: position + quote.length };
};

const cells = (line: string, start: number) => {
  const parts: Cell[] = [];
  let last = line.indexOf("│");
  while (last !== -1) {
    const next = line.indexOf("│", last + 1);
    if (next < 0) break;
    parts.push(cell(line.slice(last + 1, next), start + last + 1));
    last = next;
  }
  return parts;
};

const isBoxHeader = (row: Cell[], isField: IsField) => {
  if (row[0]?.value !== "(index)") return isHeader(row, isField);
  return isHeader([{ ...row[0], value: "index" }, ...row.slice(1)], isField);
};

const headerLabels = (records: Records, header: Cell[], isField: IsField) => {
  for (const { start, value } of header) {
    if (isField(value)) records.printedSyntax.push({ start, end: start + value.length });
  }
};

const borders = (records: Records, row: Cell[], line: string, offset: number) => {
  let cursor = offset + line.indexOf("│");
  for (const { start, value } of row) {
    records.printedSyntax.push({ start: cursor, end: start });
    cursor = start + value.length;
  }
  records.printedSyntax.push({ start: cursor, end: offset + line.lastIndexOf("│") + 1 });
};

// Require a header and matching horizontal rule. A clipped or shifted
// row must not attach an adjacent field name to an unrelated value.
export const scanBoxes = (input: string, records: Records, isField: IsField) => {
  if (!input.includes("┼") || !input.includes("│")) return;
  let header: Cell[] = [];
  let headerLine = "",
    headerOffset = 0;
  let inBody = false;
  let start = 0;
  for (const end of input.matchAll(/\n|\\n(?=[│└┌├])|$/g)) {
    const offset = start;
    const line = input.slice(offset, end.index);
    start = end.index + end[0].length;
    const separator = line.match(/├─+(?:┼─+)+┤/);
    if (separator && !line.includes("│") && header.length === separator[0].split("┼").length) {
      if (!inBody) {
        headerLabels(records, header, isField);
        borders(records, header, headerLine, headerOffset);
      }
      inBody = true;
      continue;
    }
    const row = cells(line, offset);
    if (inBody && row.length === header.length) {
      borders(records, row, line, offset);
      addRow(records, header, row);
      continue;
    }
    inBody = false;
    header = isBoxHeader(row, isField) ? row : [];
    headerLine = line;
    headerOffset = offset;
  }
};
