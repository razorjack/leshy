import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const company = "Juniper Orchard LLC";
const field = "company=" + company;
const config = resolveConfig();

it("finishes a company after finding both full and abbreviated references", async () => {
  const input = company + "\n" + field + " # saved\nJuniper";
  const result = await scrub(input, { config });
  expect(result.output).toBe(
    "Bosco, Jast and Herzog LLC\ncompany=Bosco, Jast and Herzog LLC # saved\nTremblay - Schamberger",
  );
  expect(result.replacements.map((r) => input.slice(r.sourceStart, r.sourceEnd))).toEqual([
    company,
    company,
    "Juniper",
  ]);
});

it("keeps delimiters and uses the quoted field mapping with different salts", async () => {
  for (const salt of ["", "other"]) {
    const settings = { config: resolveConfig({}, { salt }) };
    const reference = await scrub('company="' + company + '"', settings);
    for (const ending of ["", "\r\nseq=17", " | ready", " next=ready", " # queued"]) {
      const input = field + ending;
      expect((await scrub(input, settings)).output).toBe(
        "company=" + reference.replacements[0]!.fake + ending,
      );
    }
  }
});

it("does not extend over an unrelated phrase, action, field key or explicit keep", async () => {
  for (const rest of [" failed", " from Baker GmbH", " Orchard LLC pending", " queue=LLC"]) {
    const result = await scrub("company=Juniper" + rest, { config });
    expect(result.output.endsWith(rest), rest).toBe(true);
  }
  const input = company + "\n" + field;
  const kept = resolveConfig({}, { keep: [company] });
  expect((await scrub(input, { config: kept })).output).toBe(input);
  const partial = resolveConfig({}, { keep: ["Orchard"] });
  expect((await scrub(field, { config: partial })).output.endsWith(" Orchard LLC")).toBe(true);
  const manual = resolveConfig({}, { redact: ["Orchard"] });
  expect((await scrub(field, { config: manual })).replacements[1]?.type).toBe("manual");
  const disabled = resolveConfig({ disable: ["org"] });
  expect((await scrub(field, { config: disabled })).output).toBe(field);
  const assignment = await scrub(field + "\n" + company + "=yes", { config });
  expect(assignment.output.endsWith(" Orchard LLC=yes")).toBe(true);
});

it("allows a contained model fragment but leaves a crossing prediction intact", async () => {
  const input = field + " # extra";
  const start = input.indexOf("Orchard");
  const detect = (end: number) => async (): Promise<Span[]> => [
    {
      type: "address",
      detector: "address",
      start,
      end,
      text: input.slice(start, end),
      source: "semantic",
      score: 0.9,
    },
  ];
  const contained = await scrub(input, { config, semantic: detect(field.length) });
  expect(contained.replacements.map((r) => r.type)).toEqual(["org"]);
  const crossed = await scrub(input, { config, semantic: detect(input.length) });
  expect(crossed.replacements.at(-1)?.sourceEnd).toBe(input.length);
});
