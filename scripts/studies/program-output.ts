import { readFileSync } from "node:fs";
import type { PrecisionCase } from "./precision.ts";

export interface ProgramCase extends PrecisionCase {
  role: "collision" | "unrelated" | "repeat";
  surname: string;
}

const rowsFor = (format: string, message: string, word: string): ProgramCase[] => {
  const surname = word[0]!.toUpperCase() + word.slice(1).toLowerCase();
  const rows: ProgramCase[] = [];
  for (const first of [true, false]) {
    for (const role of ["collision", "unrelated", "repeat"] as const) {
      const name = "Nina " + (role === "unrelated" ? "Moreno" : surname);
      const field = 'full_name="' + name + '"';
      const other = role === "repeat" ? "Please ask " + surname + " about this." : message;
      const input = first ? field + "\n" + other : other + "\n" + field;
      const start = (first ? 0 : other.length + 1) + 'full_name="'.length;
      const offset = first ? field.length + 1 : 0;
      const gold = [{ start, end: start + name.length, type: "person" }];
      const controls = [];
      if (role === "repeat") {
        const at = offset + "Please ask ".length;
        gold.push({ start: at, end: at + surname.length, type: "person" });
      } else controls.push({ start: offset, end: offset + message.length });
      gold.sort((a, b) => a.start - b.start);
      rows.push({
        input,
        role,
        surname,
        format,
        id: [format, word, Number(first), role].join("/"),
        gold,
        controls,
      });
    }
  }
  return rows;
};

export const programCases = (): ProgramCase[] => {
  const messages: unknown = JSON.parse(
    readFileSync(new URL("./program-output.json", import.meta.url), "utf8"),
  );
  if (!messages || typeof messages !== "object" || Array.isArray(messages))
    throw new Error("Missing programs");
  const rows: ProgramCase[] = [];
  for (const [format, message] of Object.entries(messages)) {
    if (typeof message !== "string") throw new Error("Invalid message");
    const words = new Set(
      Array.from(message.matchAll(/\b[a-z]{4,}\b/gi), (m) => m[0].toLowerCase()),
    );
    for (const word of words) rows.push(...rowsFor(format, message, word));
  }
  return rows;
};
