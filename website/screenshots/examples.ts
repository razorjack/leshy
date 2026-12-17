import type { Locator, Page } from "playwright";
import { originalPane, scrub, scrubbedPane } from "./app.ts";
import { EXAMPLES } from "./documents.ts";
import type { Example, Line, Piece } from "./manifest.ts";

/** Scrubs each example in the app and reads back both panes, highlights included. */
export const readExamples = async (page: Page): Promise<Record<string, Example>> => {
  const examples: Record<string, Example> = {};
  for (const [name, text] of Object.entries(EXAMPLES)) {
    await scrub(page, text);
    const original = await readPieces(originalPane(page).locator("div.editor[aria-hidden]"));
    const scrubbed = await readPieces(scrubbedPane(page).locator("div.whitespace-pre-wrap"));
    examples[name] = { original: splitLines(original), scrubbed: splitLines(scrubbed) };
  }
  return examples;
};

/** Plain text as strings, and each highlighted value with its color group. */
const readPieces = (editor: Locator): Promise<Piece[]> =>
  editor.evaluate((element) => {
    const pieces: Array<string | { text: string; group: string }> = [];
    for (const node of element.childNodes) {
      const text = node.textContent ?? "";
      if (text === "") continue;
      const group = node instanceof Element ? /\bmark-(\w+)/.exec(node.className)?.[1] : undefined;
      pieces.push(group ? { text, group } : text);
    }
    return pieces;
  });

const splitLines = (pieces: Piece[]): Line[] => {
  const lines: Line[] = [[]];
  for (const piece of pieces) {
    if (typeof piece !== "string") {
      lines.at(-1)!.push(piece);
      continue;
    }
    const [continued, ...following] = piece.split("\n");
    if (continued) lines.at(-1)!.push(continued);
    for (const text of following) lines.push(text ? [text] : []);
  }
  // The app ends the original pane with a line break of its own.
  while (lines.at(-1)?.length === 0) lines.pop();
  return lines;
};
