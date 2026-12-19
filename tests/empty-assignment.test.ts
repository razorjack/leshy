import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scanKeyValues } from "../src/core/detect/keyContext.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();

it("rescans a field after an empty assignment without changing its syntax", async () => {
  for (const prefix of ["Reason=\n", "Reason =>\r\n  ", "details:\n\n", "🚩 notes= \n\t"]) {
    for (const line of [
      'full_name="Ada Jones"',
      '"full_name": "Ada Jones"',
      ':full_name => "Ada Jones"',
      "**full_name**: Ada Jones",
      "full_name:Ada Jones",
    ]) {
      const input = prefix + line + "\nseq=17";
      const result = await scrub(input, { config });
      expect(result.output, input).toBe(input.replace("Ada Jones", "Jakob Sipes"));
      expect(result.replacements[0]?.sourceStart).toBe(input.indexOf("Ada"));
    }
  }
});

it("retains the parent match when the continuation is itself sensitive", async () => {
  for (const parent of ["password=", "token =>", "session_id:"]) {
    for (const value of ["name=Bee", "state=ready", "count=13"]) {
      const prefix = parent + "\n";
      const input = prefix + value + "\nseq=17";
      const result = await scrub(input, { config });
      expect(result.replacements, input).toMatchObject([
        { sourceStart: prefix.length, sourceEnd: prefix.length + value.length },
      ]);
      expect(result.output).not.toContain(value);
      expect(result.output.endsWith("\nseq=17")).toBe(true);
    }
  }
});

it("respects disabled detectors and keeps metadata unchanged", async () => {
  const input = 'Reason=\nfull_name="Ada Jones"\nseq=17';
  const disabled = resolveConfig({ disable: ["person"] });
  expect((await scrub(input, { config: disabled })).output).toBe(input);
  const kept = resolveConfig({}, { keep: ["Ada Jones"] });
  expect((await scrub(input, { config: kept })).output).toBe(input);
  const metadata = "Reason=\ncount=3\nstate=ready";
  expect((await scrub(metadata, { config })).output).toBe(metadata);
});

it("advances through consecutive empty fields and reports each key once", () => {
  const input = "Reason=\nlog =>\nnotes:\nprofile.last_name=Gruber\nseq=17";
  const fields = scanKeyValues(input);
  expect(fields.map(({ key }) => key)).toEqual([
    "Reason",
    "log",
    "notes",
    "profile.last_name",
    "seq",
  ]);
  expect(fields[3]?.valueStart).toBe(input.indexOf("Gruber"));
  expect(scanKeyValues("Reason=\n".repeat(200) + "full_name=Ana")).toHaveLength(201);
});

it("does not grant nested database IDs, timestamps or fake hosts an exemption inside a secret", async () => {
  for (const value of ["id=alice", "order_id=4918", "created_at=2025-01-01", "host=demo.example"]) {
    for (const prefix of ["password:\n  ", "token=\n", "session_id =>\r\n\t"]) {
      const result = await scrub(prefix + value, { config });
      expect(result.replacements, prefix + value).toMatchObject([
        { sourceStart: prefix.length, sourceEnd: prefix.length + value.length },
      ]);
    }
    const input = "Reason=\n" + value;
    expect((await scrub(input, { config })).output).toBe(input);
  }
});

it("retains a child extending past the first sensitive token", async () => {
  const input = "password=\nfull_name=Ada Jones\nstate=ready";
  const result = await scrub(input, { config });
  expect(result.output).not.toContain("Ada");
  expect(result.output).not.toContain("Jones");
  expect(result.output.endsWith("\nstate=ready")).toBe(true);
});
