import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { detect, scrub } from "../src/core/engine.ts";
import { styles, unstyled } from "../src/core/detect/terminal.ts";
import { ownerCases } from "../scripts/studies/context-owner-panel.ts";
import type { Span } from "../src/core/types.ts";

const repeat = async (before: string, command: string, salt = "leshy-v1", early = true) => {
  const name = "Nina Branch";
  const input = before + "\nrequested by " + command + name + "\x1b[0m";
  const start = input.lastIndexOf(name) - Number(early),
    end = input.length - "\x1b[0m".length;
  const seed: Span = {
    type: "person",
    detector: "person",
    source: "semantic",
    start,
    end,
    score: 0.99,
    text: input.slice(start, end),
  };
  const context = { config: resolveConfig({ locale: "en", salt }), semantic: async () => [seed] };
  const spans = await detect(input, context);
  const owners = spans.flatMap((span) => (span.name ? [span.name.of] : []));
  const result = await scrub(input, context);
  expect(styles(result.output)).toBe(styles(input));
  return { owners, output: unstyled(result.output), spans };
};

it("uses the visible owner for a complete styled repeat of a prediction starting on the style terminator", async () => {
  const text = "with \x1b[1m\x1b[38;5;172mNina Branch\x1b[0m";
  for (const salt of ["leshy-v1", "second-study-salt"]) {
    const { owners, output, spans } = await repeat(text, "\x1b[35m", salt);
    expect(owners).toEqual(["Nina Branch", "Nina Branch"]);
    expect(spans.map((s) => s.text)).toEqual(["Nina", "Branch", "Nina Branch"]);
    const exact = await repeat(text, "\x1b[35m", salt, false);
    expect(output).toBe(exact.output);
    if (salt === "leshy-v1") expect(output).toBe("with Muriel Kuhn\nrequested by Muriel Kuhn");
  }
});

it("retains a real m and ignores incomplete, printed and oversized color escapes", async () => {
  for (const command of ["m", "\x1b[32mm", "[32m", "\\x1b[32m", "\x1b[1234m"]) {
    const { owners } = await repeat("with \x1b[32mNina Branch\x1b[0m", command);
    expect(owners).toEqual(["mNina Branch", "mNina Branch"]);
  }
});

it("does not apply the ownership change to lone words, reversed names or unstyled copies", async () => {
  for (const first of [
    "Switched to a new Branch",
    "with \x1b[31mBranch Nina\x1b[0m",
    "with Nina Branch",
  ]) {
    const { owners } = await repeat(first, "\x1b[31m");
    expect(owners.length).toBeGreaterThan(0);
    expect(new Set(owners)).toEqual(new Set(["mNina Branch"]));
  }
});

it("keeps every worker fixture paired with a second identical name", () => {
  const rows = ownerCases();
  expect(rows).toHaveLength(2304);
  expect(new Set(rows.map((r) => r.input)).size).toBe(rows.length);
  for (const row of rows) {
    const [first, last] = row.gold;
    if (
      !first ||
      !last ||
      first.start < 0 ||
      first.end >= last.start ||
      row.input.slice(first.start, first.end) !== row.input.slice(last.start, last.end)
    )
      throw Error(row.id);
  }
});
