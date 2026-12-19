import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";
import { nodeRecords } from "../scripts/studies/node-records.ts";

const config = resolveConfig();
const header = "│ (index) │ full_name │ status │";
const rule = "├──┼──┼──┤";
const line = "│ 0 │ \x1b[32m'Nina Branch'\x1b[39m │ OK │";
const table = [header, rule, line].join("\r\n");

const predicted = (input: string, parts: string[]) => async (): Promise<Span[]> =>
  parts.map((text) => {
    const start = input.indexOf(text);
    if (start < 0) throw Error(text);
    return {
      start,
      end: start + text.length,
      type: "org",
      detector: "org",
      source: "semantic",
      score: 0.99,
      text,
    };
  });

it("preserves a header separator between two model hits without exempting an unknown heading", async () => {
  const first = "│ (index) │ company │ email │ Nina Branch │";
  const input = [first, "├──┼──┼──┼──┤", "│ 0 │ 'Oak LLC' │ 'user@example.test' │ 4 │"].join("\n");
  const semantic = predicted(input, ["company │ email", "Nina Branch"]);
  const result = await scrub(input, { config, semantic });
  expect(result.replacements.map((edit) => input.slice(edit.sourceStart, edit.sourceEnd))).toEqual([
    "Nina Branch",
    "Oak LLC",
    "user@example.test",
  ]);
});

it("does not turn a quote or comma adjacent to a colored value into a separate fake", async () => {
  const input = "{ full_name: \x1b[32m'Nina Branch'\x1b[39m,\n  state: 'ok' }";
  const semantic = predicted(input, ["'Nina", "39m,\n"]);
  const result = await scrub(input, { config, semantic });
  expect(result.output).toBe(input.replace("Nina Branch", "Muriel Kuhn"));
});

it("keeps cell quotes, colors, line endings and adjacent technical fields byte for byte", async () => {
  const expected = table.replace("Nina Branch", "Muriel Kuhn");
  expect((await scrub(table, { config })).output).toBe(expected);
  const wrap = (detail: string) => JSON.stringify({ detail });
  expect((await scrub(wrap(table), { config })).output).toBe(wrap(expected));
  const kept = resolveConfig({}, { keep: ["Nina Branch"] });
  expect((await scrub(table, { config: kept })).output).toBe(table);
});

it("requires both a recognized header and a matching separator before reading full rows", async () => {
  for (const input of [
    table.replace(rule, ""),
    table.replace(rule, "├──┼──┤"),
    table.replace("full_name", "status"),
    table.replace("│ 0 │", "│ 0 │ extra │"),
    table.replace(rule, rule + "\nend"),
    table.slice(0, -1),
  ]) {
    expect((await scrub(input, { config })).output, input).toBe(input);
  }
});

it("stops at a footer and begins again at a second header", async () => {
  const extra = "│ 1 │ 'Lena Walker' │ OK │";
  const input = [
    table,
    "└──┴──┴──┘",
    extra,
    header,
    rule,
    extra.replace("Lena Walker", "Nina Branch"),
  ].join("\n");
  expect((await scrub(input, { config })).output).toBe(
    input.replaceAll("Nina Branch", "Muriel Kuhn"),
  );
});

it("locates every marked value in two rows of each Node table rendering", async () => {
  const cases = nodeRecords("development").filter((row) =>
    row.id.startsWith("development/0/2/0/mixed/table"),
  );
  expect(cases).toHaveLength(6);
  for (const row of cases) {
    const result = await scrub(row.input, { config });
    const ranges = result.replacements.map(({ sourceStart, sourceEnd }) => [
      sourceStart,
      sourceEnd,
    ]);
    const expected = [...row.gold].sort((a, b) => a.start - b.start);
    expect(ranges, row.format).toEqual(expected.map(({ start, end }) => [start, end]));
  }
});

it("keeps terminal colors and printed quotes outside an address", async () => {
  const styles = ["\x1b[32m", "\\x1B[32m", "\\u001b[38;2;123;123;230m", "\x1b[0;32m"];
  for (const local of ["record0", "d'arcy", "32m'record0", "a".repeat(62), "b".repeat(64)]) {
    const email = local + "@acorn.test";
    const plain = (await scrub(email, { config })).output;
    expect(plain).not.toContain(email);
    for (const style of styles) {
      for (const quote of ["'", ""]) {
        const render = (text: string) => style + quote + text + quote + style;
        const input = render(email);
        const result = await scrub(input, { config });
        expect(result.output, input).toBe(render(plain));
        expect(result.replacements).toHaveLength(1);
        const edit = result.replacements[0]!;
        expect(input.slice(edit.sourceStart, edit.sourceEnd)).toBe(email);
      }
    }
  }
});

it("does not discard a valid local prefix without a complete style", async () => {
  for (const input of ["32m'record0@acorn.test", "32Mrecord0@acorn.test", "m@acorn.test"]) {
    const result = await scrub(input, { config });
    expect(result.replacements).toMatchObject([
      { sourceStart: 0, sourceEnd: input.length, detector: "email" },
    ]);
  }
});

it("keeps a recognized column label and trims model spans at two data cells", async () => {
  const input = [
    "│ (index) │ organization │ note │ extra │",
    "├──┼──┼──┼──┤",
    "│ 0 │ 'Tern Labs' │ 'Nina Branch' │ 'Ada Park' │",
  ].join("\n");
  const semantic = async () =>
    ["organization", "Nina Branch' │ 'Ada Park"].map((text) => {
      const start = input.indexOf(text);
      return {
        type: "org" as const,
        detector: "org",
        source: "semantic" as const,
        score: 0.99,
        text,
        start,
        end: start + text.length,
      };
    });
  const result = await scrub(input, { config, semantic });
  expect(result.replacements.map((edit) => input.slice(edit.sourceStart, edit.sourceEnd))).toEqual([
    "Tern Labs",
    "Nina Branch",
    "Ada Park",
  ]);
  expect(result.output.split("\n")[0]).toBe(input.split("\n")[0]);
});

it("does not turn a closing quote into an extra company after resolving a colored cell", async () => {
  const input = table.replace("full_name", "organization").replace("Nina Branch", "Copper Trail");
  const text = "Copper Trail'\x1b";
  const start = input.indexOf(text);
  const result = await scrub(input, {
    config,
    semantic: async () => [
      {
        type: "org",
        detector: "org",
        source: "semantic",
        text,
        start,
        end: start + text.length,
        score: 0.47,
      },
    ],
  });
  expect(result.replacements.map((edit) => input.slice(edit.sourceStart, edit.sourceEnd))).toEqual([
    "Copper Trail",
  ]);
  expect(result.output).toBe(input.replace("Copper Trail", result.replacements[0]!.fake));
});
