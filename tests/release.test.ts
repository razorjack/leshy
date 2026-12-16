import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

const config = resolveConfig();
const clean = async (input: string) => (await scrub(input, { config })).output;

it("never reports unchanged or forbidden generator output as a replacement", async () => {
  const input = '{"phone":"２０２５５５０１８３","mobile":"1-800-ELENACHO"}';
  const output = await clean(input);
  expect(output).not.toMatch(/２０２|ELENACHO/);
  for (const constant of ["Lee", "'", "same"]) {
    const custom = resolveConfig({
      detectors: [
        {
          id: "bad",
          type: "bad",
          kind: "key",
          enabled: true,
          label: "Bad",
          keys: /^bad$/,
          generate: () => constant,
        },
      ],
    });
    const result = await scrub("bad=Lee bad=Kay bad=Kay", { config: custom });
    const [first, second, repeat] = result.replacements;
    expect(result.output).not.toMatch(/Lee|Kay|'/);
    expect(first?.fake).not.toBe(second?.fake);
    expect(second?.fake).toBe(repeat?.fake);
  }
});
it("keeps numbers and ISO birthdays valid", async () => {
  const output = await clean('{"ssn":123456789,"date_of_birth":"1980-12-03T00:00:00.000Z"}');
  expect(JSON.parse(output)).toMatchObject({ ssn: expect.any(Number) });
  expect(output).toContain("T00:00:00.000Z");
  expect(output).not.toContain("1980-12-03");
});
