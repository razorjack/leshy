import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { readPanel, render, sides } from "../../edition2/panel/input.ts";
import { transferPanel } from "../transfer-panel.ts";
import { codes } from "./programs.ts";
import type { Range } from "./incidents.ts";

interface Plain {
  id: string;
  panel: string;
  input: string;
  clean: boolean;
  gold: Range[];
  sensitive: Range[];
}
const sources = (): Plain[] => {
  const publicRows = readPanel().incidents.flatMap((incident) =>
    sides.map((side) => {
      const row = render(incident, side, "plain");
      const sensitive = row.marks.filter((m) => m.role !== "tech");
      return {
        panel: "public",
        id: incident.id,
        input: row.input,
        clean: side === "clean",
        sensitive,
        gold: sensitive.filter((m) => !m.ambiguous),
      };
    }),
  );
  const earlier = transferPanel()
    .filter((r) => r.format === "plain" && r.id.includes("/alone/"))
    .map(({ id, input, gold }) => ({
      panel: "earlier",
      id: id.split("/")[1]!,
      input,
      clean: !gold.length,
      sensitive: gold,
      gold,
    }));
  return [...publicRows, ...earlier];
};
const grep = (rows: Plain[], code: string) => {
  const plain = rows.map((r) => r.input + "\n").join("");
  const output = execFileSync(
    "/usr/bin/grep",
    [
      "--color=always",
      "-C",
      String(plain.split("\n").length),
      "-E",
      "[[:alpha:]_][[:alnum:]_.-]*[=:]",
    ],
    {
      env: { LC_ALL: "C", GREP_COLOR: code, TERM: "xterm-256color" },
      input: plain,
      encoding: "utf8",
    },
  );
  assert.equal(stripVTControlCharacters(output), plain);
  const lines = output.split("\n");
  const styled = rows.map((r) => lines.splice(0, r.input.split("\n").length).join("\n"));
  assert.deepEqual(lines, [""]);
  return styled;
};

export const projectRaw = (row: Plain, input: string, code: string) => {
  const open = "\x1b[" + code + "m\x1b[K",
    close = "\x1b[m\x1b[K";
  const positions: number[] = [],
    styled: boolean[] = [];
  let active = false,
    events = 0;
  for (let i = 0; i < input.length; ) {
    const marker = active ? close : open;
    if (input.startsWith(marker, i)) {
      active = !active;
      if (active) events++;
      i += marker.length;
      continue;
    }
    assert.equal(input[i], row.input[positions.length]);
    positions.push(i++);
    styled.push(active);
  }
  assert(!active && positions.length === row.input.length);
  const overlap = row.sensitive.some((m) => styled.slice(m.start, m.end).some(Boolean));
  const targets = row.gold.map((m) =>
    Array.from(row.input.slice(m.start, m.end).matchAll(/[\p{L}\p{N}]/gu), (v) => {
      const start = positions[m.start + v.index]!;
      return { start, end: start + v[0].length };
    }),
  );
  return { panel: row.panel, id: row.id, clean: row.clean, input, events, overlap, targets };
};

export const raw = () => {
  const rows = sources();
  const [a, b] = codes.map((code) => grep(rows, code));
  return rows.map((row, i) => {
    const left = projectRaw(row, a![i]!, codes[0]);
    const right = projectRaw(row, b![i]!, codes[1]);
    assert.equal(left.input.replaceAll("\x1b[1;35m", "\x1b[35;1m"), right.input);
    assert.deepEqual({ ...left, input: right.input }, right);
    return [left, right] as const;
  });
};
