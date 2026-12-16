import { describe, expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();

/** Stands in for the model: tags each given text wherever it first occurs. */
const tagging =
  (type: string, ...texts: string[]) =>
  (input: string): Promise<Span[]> =>
    Promise.resolve(
      texts.map((text) => {
        const start = input.indexOf(text);
        if (start < 0) throw new Error("Text not in input: " + text);
        const end = start + text.length;
        return { start, end, text, type, detector: type, source: "semantic", score: 0.9 };
      }),
    );

const scrubbed = async (input: string, type: string, ...texts: string[]): Promise<string> =>
  (await scrub(input, { config, semantic: tagging(type, ...texts) })).output;

describe("model spans next to structure", () => {
  it("never joins two lines", async () => {
    const input = "report;owner\n42;Anna Nowak;open";
    const output = await scrubbed(input, "person", "owner\n42;Anna Nowak");
    expect(output.split("\n")).toHaveLength(2);
    expect(output).toMatch(/\n.*;open$/);
    expect(output).not.toContain("Anna");
  });

  it("does not glue neighbouring names across a line break", async () => {
    const output = await scrubbed("Anna Nowak\nPiotr Wrona", "person", "Anna Nowak", "Piotr Wrona");
    expect(output.split("\n")).toHaveLength(2);
  });

  it("keeps the value covered when the span also touches its key", async () => {
    const input = '{"handled by": "x", "reviewer": "Anna Nowak"}';
    const output = await scrubbed(input, "person", 'reviewer": "Anna Nowak');
    expect(output).toMatch(/^\{"handled by": "x", "reviewer": "[^"]+"\}$/);
    expect(output).not.toContain("Anna Nowak");
  });
});
