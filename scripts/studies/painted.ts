/// <reference types="node" />
import { styleText } from "node:util";
import type { Case } from "../climb/data.ts";

const values = [
  ["Amelia Brooks", "Ruby Console"],
  ["Jasper Nilsson", "Jasmine Runner"],
  ["Selma Öztürk", "Victor Mono"],
  ["Beata Olszewska", "Amber Theme"],
  ["Tariq Saeed", "Julia Kernel"],
  ["Daniel Arendt", "Phoenix Live"],
  ["Yuki Tanaka", "Iris Palette"],
  ["Leonie Adler", "Azure Portal"],
  ["Lara Figueroa", "Jackson Mapper"],
  ["Sven Larsson", "Forest Green"],
  ["Zélie Caron", "Jet Stream"],
  ["Nora Meyer", "Crystal Reports"],
  ["Óscar Valdés", "Retry Policy"],
  ["陶 明远", "Print Layout"],
  ["Алла Романенко", "Preview Pane"],
  ["Ronan O’Shea", "Log Viewer"],
] as const;
const phrases = [
  ["Awaiting confirmation from @.", "Current font: @."],
  ["@ changed the lock", "@ changed the layout"],
  ["Someone invited @ to the room", "Someone added @ to the toolbar"],
  ["09:14 <@> what happened?", "09:14 [@] starting renderer"],
  ["Source: @ (technician)", "Source: @ (widget)"],
  ["initial approver => @", "initial tab => @"],
  ['trace: scheduleReview("@")', 'trace: selectTheme("@")'],
  ["Powiadomiono: @", "Nazwa panelu: @"],
] as const;
const colors = {
  node: (s: string) => styleText("magenta", s, { validateStream: false }),
  nested: (s: string) => styleText(["bold", "cyan"], s, { validateStream: false }),
  palette: (s: string) => "\x1b[38;5;110m" + s + "\x1b[0m",
  literal: (s: string) => "[35m" + s + "[39m",
};
export const paintedCases = () => {
  const rows: Case[] = [];
  for (const [index, pair] of values.entries()) {
    const lines = Array.from(
      { length: 24 },
      (_, j) => "trace/" + (index + j) + " cache flush after " + j + " ms",
    );
    for (const [layout, phrasesForRole] of phrases.entries()) {
      for (const [side, value] of pair.entries()) {
        for (const [style, paint] of Object.entries(colors)) {
          const record = phrasesForRole[side]!.replace("@", paint(value));
          for (const offset of [0, 4, 22]) {
            const input = offset
              ? [...lines.slice(0, offset), record, ...lines.slice(offset)].join("\n")
              : record;
            const start = input.indexOf(value);
            if (start < 0 || input.indexOf(value, start + 1) >= 0) throw Error("Ambiguous mark");
            const gold = side ? [] : [{ start, end: start + value.length, type: "person" }];
            rows.push({
              input,
              format: style,
              id: [layout, index, side, style, offset].join("/"),
              gold,
            });
          }
        }
      }
    }
  }
  return rows;
};
