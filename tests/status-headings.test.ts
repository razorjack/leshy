import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();
const matches = async (input: string, entries: Span[] = []) => {
  const out = await scrub(input, { config, semantic: async () => entries });
  return out.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd));
};

it("keeps complete status headings without suppressing a real speaker or a following name", async () => {
  for (const heading of [
    "Access Denied",
    "ŻĄDANIE ODRZUCONE",
    "Download Fehlgeschlagen",
    "TÂCHE TERMINÉE",
    "CONEXIÓN PERDIDA",
    "Richiesta Rifiutata",
    "OPERAÇÃO CANCELADA",
  ]) {
    const text = "[17:25] " + heading + ': full_name="Aria Bell"\r\n12:34:56 Celia Stone: Hi!';
    expect(await matches(text), heading).toEqual(["Aria Bell", "Celia Stone"]);
  }
});

it("checks independent names before dropping a heading, including suffixes and decomposed accents", async () => {
  const text = '11:23 ACCÈS REFUSÉ: retry\ncompany="Accès Refusé LLC"';
  expect(await matches(text)).toEqual(["ACCÈS REFUSÉ", "Accès Refusé LLC"]);
  const colored = '19:26 \x1b[33mACCESS DENIED\x1b[m: retry\ncompany="Access Denied"';
  expect(await matches(colored)).toEqual(["ACCESS DENIED", "Access Denied"]);
  expect(await matches("11:23 ACCESS DENIED: retry\n11:24 Access Denied: failed")).toEqual([]);
});

it("does not suppress the rest of a longer name or an explicit manual correction", async () => {
  const text = "10:32 Task Completed Smith: Hi!";
  expect(await matches(text)).toEqual(["Task Completed Smith"]);
  const forced = resolveConfig({}, { redact: ["Task Completed"] });
  expect(
    (await scrub("10:32 Task Completed: retry", { config: forced })).replacements[0]?.detector,
  ).toBe("manual");
});

it("limits suppression to spans inside the label, even when the model includes time", async () => {
  const text = "08:34 Request Failed: Alba White";
  const hit = (value: string): Span => ({
    start: text.indexOf(value),
    end: text.indexOf(value) + value.length,
    text: value,
    detector: "person",
    type: "person",
    score: 0.99,
    source: "semantic",
  });
  expect(await matches(text, [hit("08:34 Request Failed"), hit("Alba White")])).toEqual([
    "Alba White",
  ]);
});
