import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const name = "Élodie Hervé";
const field = 'full_name="' + name.normalize("NFD") + '"';
const config = resolveConfig();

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
