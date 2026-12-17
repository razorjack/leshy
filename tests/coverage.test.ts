import { describe, expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";
import { clean, coverage } from "./fixtures/coverage.ts";
import { probeInput } from "./fixtures/release.ts";

const config = resolveConfig();
const isJson = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

const title = (text: string): string => JSON.stringify(text).slice(0, 90);

for (const [area, samples] of Object.entries(coverage)) {
  describe("covers " + area, () => {
    for (const marked of samples) {
      it(title(marked), async () => {
        const { input, fragments } = probeInput(marked);
        const { output, replacements } = await scrub(input, { config });
        for (const fragment of fragments) expect(output).not.toContain(fragment);
        for (const { fake, sourceStart, sourceEnd } of replacements)
          expect(fake).not.toBe(input.slice(sourceStart, sourceEnd));
        expect(output.split("\n")).toHaveLength(input.split("\n").length);
        expect(isJson(output)).toBe(isJson(input));
      });
    }
  });
}

for (const [area, inputs] of Object.entries(clean)) {
  describe("leaves clean " + area, () => {
    for (const input of inputs) {
      it(title(input), async () => {
        expect((await scrub(input, { config })).output).toBe(input);
      });
    }
  });
}

it("replaces the argument of a printed call and keeps its name", async () => {
  const { output } = await scrub('{"phone": Decimal("601234567"), "city": None}', { config });
  expect(output).toMatch(/^\{"phone": Decimal\("\d{9}"\), "city": None\}$/);
});

describe("opt-in traits", () => {
  const input =
    '{"age":37,"gender":"female","religion":"catholic","diagnosis":"type 2 diabetes","marital_status":"divorced","blood_type":"AB-","salary":184000,"nationality":"Polish","sexual_orientation":"gay"}';
  const traits = [
    "age",
    "gender",
    "beliefs",
    "health",
    "marital-status",
    "blood-type",
    "income",
    "origin",
    "orientation",
  ];

  it("are left alone by default", async () => {
    expect((await scrub(input, { config })).output).toBe(input);
  });

  it("are replaced once enabled, and the JSON keeps its value types", async () => {
    const { output } = await scrub(input, { config: resolveConfig({ enable: traits }) });
    const before = JSON.parse(input) as Record<string, unknown>;
    const after = JSON.parse(output) as Record<string, unknown>;
    for (const [key, value] of Object.entries(before)) {
      expect(after[key]).not.toBe(value);
      expect(typeof after[key]).toBe(typeof value);
    }
  });

  it("do not claim screen orientation or an image age", async () => {
    const technical = '{"orientation":"landscape","max_age":300}';
    const { output } = await scrub(technical, { config: resolveConfig({ enable: traits }) });
    expect(output).toBe(technical);
  });
});
