import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd));
};

it("recognizes complete personal and company literals without consuming argument delimiters", async () => {
  const input = "📦 db.commit(72, 'elisabeth  von kraus', 'Mercado, Finn and Hunt', 'ok')";
  expect(await matches(input)).toEqual(["elisabeth  von kraus", "Mercado, Finn and Hunt"]);
  const result = await scrub(input, { config });
  expect(result.output).toMatch(/^📦 db\.commit\(72, '[^']+', '.+', 'ok'\)$/);
  expect(await matches('["Jana O’Neil", "Fern GmbH & Co. KG", "Ready"]')).toEqual([
    "Jana O’Neil",
    "Fern GmbH & Co. KG",
  ]);
  expect(await matches('{"previous":"alice klein","next":"Load Stats"}')).toEqual(["alice klein"]);
});

it("leaves ambiguous phrases, commands and field names alone", async () => {
  for (const value of [
    "Mark Read",
    "Grace Period",
    "Server Error",
    "Dark Theme",
    "Read - Write",
    "Open File",
    "Memory 128 KB",
    "Research and Development",
  ]) {
    expect(await matches('render("' + value + '", "status")')).toEqual([]);
  }
  expect(await matches('{"Elisabeth Kraus":"ok","label":"Company Name"}')).toEqual([]);
});

it("respects the source length of escaped apostrophes inside a literal", async () => {
  for (const literal of ["alice o''neil", "alice o\\'neil", "alice o’neil"]) {
    const row = "emit('" + literal + "', 'ok')";
    expect(await matches(row)).toEqual([literal]);
    expect((await scrub(row, { config })).output).toMatch(/^emit\('.+', 'ok'\)$/);
  }
  const nested = JSON.stringify({ error: JSON.stringify({ value: "alice klein" }) });
  const output = (await scrub(nested, { config })).output;
  expect(JSON.parse(JSON.parse(output).error).value).not.toContain("klein");
});

it("respects detector selection and complete key boundaries", async () => {
  const input = 'f("Elisabeth Kraus", "Sand GmbH")';
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((d) => d.type !== "person" && d.type !== "org");
  expect((await scrub(input, { config: disabled })).output).toBe(input);
  expect(await matches('{"metaValue":"alice klein","proto":"Elisabeth Kraus"}')).toEqual([]);
});
