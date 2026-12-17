import { expect, it } from "vite-plus/test";
import { policy } from "../scripts/climb/target.ts";
import { scrub } from "../src/core/engine.ts";
import {
  completeSurname,
  recoverNames,
  nymUnits,
  nymSpans,
  trimDelimiter,
} from "../scripts/climb/predict.ts";

it("maps fallback scalars and CRLF to UTF-16 without consuming adjacent name characters", () => {
  const input = "🌲 Ada\r\nZoë!";
  const tokens = [
    "<bos>",
    "▁",
    "<0xF0>",
    "<0x9F>",
    "<0x8C>",
    "<0xB2>",
    "▁Ada",
    "<0x0D>",
    "\n",
    "▁Zo",
    "<0xC3>",
    "<0xAB>",
    "!",
    "<eos>",
  ];
  const units = nymUnits(input, tokens);
  expect(units.map(({ position, start, end }) => [position, input.slice(start, end)])).toEqual([
    [2, "🌲"],
    [6, "Ada"],
    [9, "Zo"],
    [10, "ë"],
    [12, "!"],
  ]);
  expect(input.slice(units[1]!.end, units[2]!.start)).toBe("\r\n");
});

it("rejects malformed, mismatched and truncated fallback tokens", () => {
  const align = (...tokens: string[]) => nymUnits("é!", ["<bos>", ...tokens, "<eos>"]);
  expect(() => align("<0xC3>")).toThrow();
  expect(() => align("<0xFF>")).toThrow();
  expect(() => align("<0xC3>", "<0xAA>", "!")).toThrow();
  expect(() => align("<0xC3>", "<0xA9>")).toThrow();
});

it("decodes one name across windows and retains the following log line", async () => {
  const input = "run ".repeat(221) + "Ivy Brook\n" + "ok ".repeat(80) + "done";
  const tokens = [
    "<bos>",
    ...Array<string>(221).fill("▁run"),
    "▁Ivy",
    "▁Brook",
    "\n",
    ...Array<string>(80).fill("▁ok"),
    "▁done",
    "<eos>",
  ];
  const ids = tokens.map((_, i) => i);
  let calls = 0;
  const spans = await nymSpans(
    input,
    { ids, tokens },
    ["O", "B-PERSON", "I-PERSON"],
    async (window) => {
      calls++;
      expect(window.length).toBeLessThanOrEqual(256);
      return Float32Array.from(
        window.flatMap((id) => [0, id === 222 ? 10 : 0, id === 223 ? 10 : 0]),
      );
    },
  );
  expect(calls).toBe(2);
  expect(spans).toMatchObject([{ text: "Ivy Brook", start: 884, end: 893 }]);
  expect(input.slice(spans[0]!.end)).toMatch(/^\nok .*done$/);
});

it("preserves complete JSON escapes and CSV delimiters at prediction boundaries", () => {
  const input = JSON.stringify({ line: '"Dana Stone",open' });
  const start = input.indexOf("Dana");
  const name = "Dana Stone";
  for (const suffix of ["\\", '\\"', '\\",']) {
    const text = name + suffix;
    const span = {
      start,
      end: start + text.length,
      text,
      score: 0.91,
      type: "person" as const,
      detector: "person",
      source: "semantic" as const,
    };
    const result = trimDelimiter(span, input);
    expect(result.text).toBe(name);
    expect(JSON.parse(input.slice(0, start) + "X" + input.slice(result.end))).toEqual({
      line: '"X",open',
    });
    expect(
      trimDelimiter(
        { ...span, text: name + "\\", end: start + name.length + 1 },
        " ".repeat(start) + name + "\\Folder",
      ).text,
    ).toBe(name + "\\");
  }
});

it("uses the Nym floor for standalone organizations without changing the GLiNER cutoff", async () => {
  const input = "Via Valley Labs.";
  const candidate = {
    type: "org" as const,
    detector: "org",
    score: 0.41,
    source: "semantic" as const,
    start: 4,
    end: 15,
    text: "Valley Labs",
  };
  const scan = (model: "nym-small" | "gliner-x-small") => {
    const { config, filter } = policy(model);
    return scrub(input, { config, semantic: async () => filter([candidate]) });
  };
  expect((await scan("nym-small")).output).toMatch(/^Via (?!Valley Labs).+\.$/);
  expect((await scan("gliner-x-small")).output).toBe(input);
  expect(policy("nym-small").filter([{ ...candidate, score: 0.1 }])).toEqual([]);
});

it("keeps list separators outside Nym ranges without splitting slashes inside names", () => {
  const text = "Delta/A / Central (North)";
  const span = {
    type: "org" as const,
    detector: "org",
    score: 0.9,
    source: "semantic" as const,
    start: 5,
    end: 5 + text.length,
    text,
  };
  const filter = policy("nym-small").filter;
  const result = filter([span]);
  expect(result.map((part) => part.text)).toEqual(["Delta/A", "Central", "North"]);
  const input = "Log: " + text;
  expect(result.map((part) => input.slice(part.start, part.end))).toEqual(
    result.map((part) => part.text),
  );
  expect(filter([{ ...span, type: "address" }])).toHaveLength(1);
  expect(policy("gliner-x-small").filter([span])).toEqual([span]);
});

it("retains a weak organization after separating a parenthesized value", async () => {
  const input = "Via North (River Labs)";
  const { config, filter } = policy("nym-small");
  const org = {
    type: "org" as const,
    detector: "org",
    source: "semantic" as const,
    start: 4,
    end: 21,
    text: input.slice(4, 21),
    score: 0.43,
  };
  const result = await scrub(input, { config, semantic: async () => filter([org]) });
  expect(result.output).toMatch(/^Via [^()]+ \([^()]+\)$/);
  expect(result.output).not.toMatch(/North|River Labs/);
  expect(filter([{ ...org, text: "Orbit (123)" }])).toHaveLength(1);
});

it("maps alternate casing back across whitespace changes without adopting unrelated guesses", async () => {
  const input = "🌲 eva    müller: retry\nMAYA SOTO: OK";
  const spans = await recoverNames(input, async (text) => {
    if (text === input) return [];
    expect(text).toBe("🌲 Eva Müller: retry\nMaya Soto: OK");
    return ["Eva Müller", "Maya Soto", "retry"].map((name) => ({
      start: text.indexOf(name),
      end: text.indexOf(name) + name.length,
      detector: "person",
      type: "person",
      source: "semantic",
      score: 0.93,
      text: name,
    }));
  });
  expect(spans.map((span) => span.text)).toEqual(["eva    müller", "MAYA SOTO"]);
  for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
  let calls = 0;
  await recoverNames("TRACE_ID: ACME_12", async () => {
    calls++;
    return [];
  });
  expect(calls).toBe(1);
});

it("recognizes multi-word chat speakers while preserving timestamps and technical labels", async () => {
  const input =
    "[11:32] ANNA   O’NEIL: ready?\nMax Size: 512\nServer Error: unavailable\nBuild Status: failed";
  const result = await scrub(input, { config: policy("nym-small").config });
  expect(result.output).not.toContain("O’NEIL");
  expect(result.output.startsWith("[11:32] ")).toBe(true);
  expect(result.output.endsWith(input.slice(input.indexOf(": ready")))).toBe(true);
  expect((await scrub(input, { config: policy("gliner-x-small").config })).output).toBe(input);
});

it("requires conversational evidence for labels that start with a possible first name", async () => {
  const input =
    "Job Title: engineer\nDelta Time: 40ms\nJob Status: idle\nMarta Kowalska: all done?";
  const result = await scrub(input, { config: policy("nym-small").config });
  expect(result.output.startsWith(input.slice(0, input.indexOf("Marta")))).toBe(true);
  expect(result.output.endsWith(": all done?")).toBe(true);
  expect(result.output).not.toContain("Kowalska");
});

it("extends a corroborated neighboring prediction after normalization without shifting later text", async () => {
  const input = "zoe    diaz (River and Bay) status";
  const spans = await recoverNames(input, async (text) => {
    const names = text === input ? ["Bay"] : ["River and Bay", "status"];
    return names.map((name) => ({
      start: text.indexOf(name),
      end: text.indexOf(name) + name.length,
      detector: "org",
      type: "org",
      source: "semantic",
      score: 0.91,
      text: name,
    }));
  });
  expect(spans.map((span) => input.slice(span.start, span.end))).toEqual(["Bay", "River and Bay"]);
  expect(input.slice(spans[1]!.end)).toBe(") status");
});

it("finishes a truncated surname without consuming punctuation or code suffixes", () => {
  const text = "Ida Hen";
  const span = {
    type: "person" as const,
    source: "semantic" as const,
    score: 0.87,
    detector: "person",
    text,
    start: 0,
    end: text.length,
  };
  expect(completeSurname(span, "Ida Henriksen!")).toMatchObject({ text: "Ida Henriksen", end: 13 });
  for (const tail of ["riksen_ID", "riksenId", "riksen2", ": ready", " (test)"])
    expect(completeSurname(span, text + tail)).toBe(span);
});
