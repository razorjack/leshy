import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { readPanel, render, sides, type Row } from "../../edition2/panel/input.ts";

export const programs = ["plain", "jq", "grep"] as const;
export type Program = (typeof programs)[number];
export const codes = ["1;35", "35;1"] as const;
const escaped = (value: string) => JSON.stringify(value).slice(1, -1);

const execute = (program: Program, code: string, input: string) => {
  const env = { PATH: process.env.PATH, LC_ALL: "C", TERM: "xterm-256color" };
  if (program === "plain") return input;
  if (program === "jq") {
    return execFileSync("jq", ["-cC", "."], {
      input,
      encoding: "utf8",
      env: { ...env, JQ_COLORS: "0:39:39:39:32:0:0:" + code },
    });
  }
  return execFileSync("/usr/bin/grep", ["--color=always", "-E", '"[a-z_]+":'], {
    input,
    encoding: "utf8",
    env: { ...env, GREP_COLOR: code },
  });
};

export const logRecord = (input: string) =>
  JSON.stringify({ level: "warn", message: input, retry: false });
export const project = (row: Row, input: string) => {
  assert.equal(stripVTControlCharacters(input), logRecord(row.input));
  const body = escaped(row.input);
  const offset = input.indexOf(body);
  assert(offset >= 0 && offset === input.lastIndexOf(body));
  const position = (p: number) => offset + escaped(row.input.slice(0, p)).length;
  const marks = row.marks
    .filter((m) => m.role !== "tech" && !m.ambiguous)
    .map((m) => {
      const start = position(m.start),
        end = position(m.end);
      assert.equal(input.slice(start, end), escaped(row.input.slice(m.start, m.end)));
      return { start, end, role: m.role };
    });
  return { input, marks, panel: "public", clean: row.side === "clean" };
};
export const emissions = (program: Program) => {
  const source = readPanel().incidents.flatMap((incident) =>
    sides.map((side) => ({
      id: incident.id,
      row: render(incident, side, "plain"),
    })),
  );
  const input = source.map((s) => logRecord(s.row.input) + "\n").join("");
  const emit = (code: string) => {
    const text = execute(program, code, input);
    assert(text.endsWith("\n"));
    const lines = text.slice(0, -1).split("\n");
    assert.equal(lines.length, source.length);
    return source.map(({ id, row }, i) => {
      const record = project(row, lines[i]!);
      const openings = record.input.split("\x1b[" + code + "m").length - 1;
      assert.equal(openings, program === "plain" ? 0 : 3);
      return { id, ...record };
    });
  };
  const a = emit(codes[0]);
  if (program === "plain") return [a];
  const b = emit(codes[1]);
  for (const [i, row] of a.entries()) {
    assert.equal(row.input.replaceAll("\x1b[1;35m", "\x1b[35;1m"), b[i]!.input);
    assert.deepEqual(row.marks, b[i]!.marks);
  }
  return [a, b];
};
