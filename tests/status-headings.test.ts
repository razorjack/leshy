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

it("separates dated speakers from severity levels and neighboring events", async () => {
  for (const time of [
    "[21:37:40.038] ",
    "03:24:52,938 ",
    "[2026-03-29 12:45:12] ",
    "2026-07-26T14:50:48.278Z ",
    "2026-04-12T18:35:12+02:00 INFO ",
    "07:04:23 WARN ",
  ]) {
    const input = time + "Nina Fox: ready\r\n" + time + 'TRANSFER STARTED: full_name="Lena Scott"';
    expect(await matches(input), time).toEqual(["Nina Fox", "Lena Scott"]);
    expect(await matches(time + "Backup finished: ok\nSupport: checking")).toEqual([]);
  }
  expect(await matches("2024-12-01T30:61:19Z Nina Fox: ready")).toEqual([]);
  expect(await matches("2024-12-01T11:23:19Z Unlisted Heading: ok\nSupport: checking")).toEqual([]);
});

it("keeps an event as a message only when a speaker and the complete line support it", async () => {
  const event = "Backup Started";
  const run = async (input: string) => {
    const start = input.indexOf(event);
    const signal: Span = {
      start,
      end: start + event.length,
      text: event,
      detector: "org",
      type: "org",
      score: 0.99,
      source: "semantic",
    };
    return matches(input, [signal]);
  };
  expect(await run("08:14 Nina Fox: Backup Started #21")).toEqual(["Nina Fox"]);
  expect(await run("08:14 Nina Fox: Backup Started Today")).toContain(event);
  expect(await run('08:14 Nina Fox: Backup Started\ncompany="Backup Started LLC"')).toContain(
    event,
  );
  expect(await run('08:14 Backup Started: retry\ncompany="Backup Started"')).toContain(event);
  expect(await run("08:14 Nina Fox: Backup Started" + " ".repeat(260) + "Today")).toContain(event);
});

it("only ignores predictions confined to the clock at the start of the line", async () => {
  const input = "08:14 Nina Fox: ready\n2026-03-16T13:58:20Z Inbox: ok";
  const signals: Span[] = ["08:14", "2026-03-16T13:58:20Z"].map((text) => ({
    start: input.indexOf(text),
    end: input.indexOf(text) + text.length,
    text,
    detector: "address",
    type: "address",
    score: 0.99,
    source: "semantic",
  }));
  expect(await matches(input, signals)).toEqual(["Nina Fox"]);
});

it("requires a complete reading in a compatible unit before exempting a label", async () => {
  for (const value of ["12 kW", "0.5 W", "40 watts"]) {
    expect(await matches("19:45 Max Power: " + value)).toEqual([]);
  }
  for (const value of ["12 kW at my house", "12", "12 kg", "Can you help me?", "I'm here"]) {
    expect(await matches("19:45 Max Power: " + value)).toContain("Max Power");
  }
  const input = '19:45 Max Power: 12 kW\ncompany="Max Power LLC"';
  expect(await matches(input)).toEqual(["Max Power", "Max Power LLC"]);
  expect(await matches("12:03 TRACE VAN HORN: Hi there")).toEqual(["TRACE VAN HORN"]);
});

it("uses the message and the addressee to disambiguate a speaker", async () => {
  for (const clock of ["12:34 ", "[07:32:19.042] ", "2026-03-16T13:58:20Z "]) {
    const line = clock + "Max Power: 12 kW";
    expect(await matches(line + "\r\nAgent: checking")).toEqual([]);
    expect(await matches(line + "\nAgent: Hi Max!")).toContain("Max Power");
    expect(await matches(line + "\nAgent: Hi Leo!")).not.toContain("Max Power");
    expect(await matches(clock + "Max Power: I need a receipt")).toEqual(["Max Power"]);
    expect(await matches(clock + "Backup Started: Could you send me the file?")).toContain(
      "Backup Started",
    );
    expect(await matches(clock + "Mark Price: Ich brauche Hilfe.")).toEqual(["Mark Price"]);
  }
});

it("retains a company made of everyday words only in a corroborated position", async () => {
  const company = 'company="max power Ltd"';
  const event = "2026-03-16T13:58:20Z MAX POWER: 5 kW";
  expect(await matches(event)).toEqual([]);
  expect(await matches(company + "\n" + event)).toEqual(["max power Ltd", "MAX POWER"]);
  expect(await matches(company + "\nmax power")).toEqual(["max power Ltd"]);
});

it("keeps the UTC suffix out of a speaker replacement", async () => {
  const text = "2026-03-16T13:58:20Z BILL RATE: Can you help me?";
  const start = text.indexOf("Z");
  const suffix: Span = {
    start,
    end: start + 1,
    text: "Z",
    detector: "person",
    type: "person",
    score: 0.99,
    source: "semantic",
  };
  expect(await matches(text, [suffix])).toEqual(["BILL RATE"]);
});
