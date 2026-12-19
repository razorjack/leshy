import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const name = "Élodie Hervé";
const field = 'full_name="' + name.normalize("NFD") + '"';
const config = resolveConfig();

const prediction = (type: "org" | "address" | "person", text: string): Span => ({
  start: 0,
  end: text.length,
  type,
  text,
  source: "semantic",
  detector: type,
  score: 0.91,
});

it("uses the complete declaration for a repeated name split across detectors", async () => {
  const heading = name.toUpperCase();
  const input = heading + "\n" + field;
  for (const hit of [
    prediction("person", "ÉLODIE"),
    prediction("person", "ÉLODIE HE"),
    prediction("org", heading),
    prediction("address", heading),
  ]) {
    const result = await scrub(input, { config, semantic: async () => [hit] });
    expect(result.output).toBe('BROOKE BLANDA\nfull_name="Brooke Blanda"');
    expect(result.replacements.map((edit) => edit.type)).toEqual(["person", "person"]);
  }
});

it("leaves a company prediction intact when the name also identifies a business", async () => {
  const heading = name.toUpperCase();
  const semantic = async () => [prediction("org", heading)];
  for (const suffix of [" LLC", '\ncompany="Élodie Hervé LLC"', '\ncompany="Élodie Hervé"']) {
    const result = await scrub(heading + suffix + "\n" + field, { config, semantic });
    expect(result.replacements[0]?.type).toBe("org");
    expect(result.replacements.at(-1)?.type).toBe("person");
  }
  const input = 'company="' + heading + '"\n' + field;
  const keyed = await scrub(input, {
    config,
    semantic: async () => [{ ...prediction("person", "ÉLODIE"), start: 9, end: 15 }],
  });
  expect(keyed.replacements.map((edit) => edit.type)).toEqual(["org", "person"]);
});

it("keeps crossing spans, explicit keeps and selections inside a repeat", async () => {
  const heading = name.toUpperCase();
  const input = heading + "\n" + field;
  const crossed = await scrub("⚠ " + input, {
    config,
    semantic: async () => [prediction("address", "⚠ " + heading)],
  });
  expect(crossed.replacements[0]?.type).toBe("address");
  const semantic = async () => [prediction("person", "ÉLODIE")];
  const kept = await scrub(input, { config: resolveConfig({}, { keep: ["HERVÉ"] }), semantic });
  expect(kept.output).toContain(" HERVÉ\n");
  const selected = await scrub(input, {
    config: resolveConfig({}, { redact: ["HERVÉ"] }),
    semantic,
  });
  expect(selected.replacements[1]?.type).toBe("manual");
});

it("treats a frame or underline of equals signs as decoration around a declared name", async () => {
  for (const heading of [
    "== Élodie Hervé ==",
    "===Élodie Hervé===",
    "  Élodie Hervé\r\n  ==========  ",
  ]) {
    const input = heading + "\r\n" + field;
    const expected = heading.replace(name, "Brooke Blanda") + '\r\nfull_name="Brooke Blanda"';
    expect((await scrub(input, { config })).output).toBe(expected);
  }
});

it("respects kept name variants and explicit selections inside a heading", async () => {
  const input = "== " + name + " ==\n" + field;
  const keep = [name];
  const kept = await scrub(input, { config: resolveConfig({}, { keep }) });
  expect(kept.output).toBe('== Élodie Hervé ==\nfull_name="Brooke Blanda"');
  const manual = await scrub(input, { config: resolveConfig({}, { keep, redact: [name] }) });
  expect(manual.replacements[0]?.type).toBe("manual");
  expect(manual.output).not.toContain(name);
});

it("leaves a shared term before the closing marker and retains the assignment guard", async () => {
  for (const heading of [
    "== Open Hervé ==",
    "== Hervé ==",
    "== Élodie Hervé == current",
    "Élodie Hervé => pending",
    "Élodie Hervé === x",
    "item Élodie Hervé\n===",
  ]) {
    const input = heading + "\nstate=ready\n" + field;
    const result = await scrub(input, { config });
    expect(result.output.split("state=ready")[0], heading).toContain("Hervé");
  }
});
