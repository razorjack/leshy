import type { Replacement } from "../../../src/core/types.ts";

type Release = {
  output: string;
  replacements: Pick<Replacement, "start" | "end" | "sourceStart" | "sourceEnd">[];
};

// Remove both literal fragments and whole edits crossing the private field.
export const surrounding = (mark: { start: number; end: number }, result: Release) => {
  let left = mark.start,
    right = mark.end;
  for (const edit of result.replacements) {
    if (edit.sourceStart >= mark.end) break;
    const delta = edit.end - edit.start - (edit.sourceEnd - edit.sourceStart);
    right += delta;
    if (edit.sourceEnd <= mark.start) left += delta;
    else {
      left = Math.min(left, edit.start);
      if (edit.sourceEnd > mark.end) right = edit.end;
    }
  }
  return [result.output.slice(0, left), result.output.slice(right)];
};

export const appears = (line: string, value: string) => {
  if (!value) return false;
  for (let i = line.indexOf(value); i >= 0; i = line.indexOf(value, i + 1)) {
    if (/[\p{L}\p{M}\p{N}]$/u.test(line.slice(0, i))) continue;
    if (/^[\p{L}\p{M}\p{N}]/u.test(line.slice(i + value.length))) continue;
    return true;
  }
  return false;
};
export const search = (parts: string[], cards: Map<string, number>) => {
  const lines = parts.map((p) => p.normalize("NFC").toLowerCase());
  const ids = [];
  for (const [value, id] of cards) {
    if (lines.some((line) => appears(line, value))) ids.push(id.toString(36));
  }
  return ids.join("+") || "-";
};
