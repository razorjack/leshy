import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
it("keeps the first quoted value inside a serialized event visible to field detectors", async () => {
  for (const [key, name] of [
    ["full_name", "nona lü"],
    ["partner", "Aurora Group"],
    ["contact", "sári dai"],
    ["company", "Acre & West LLC"],
  ] as const) {
    const event = "🔧 PATCH " + key + '="' + name + '" ok=true';
    const input = JSON.stringify({ message: event, level: "debug" });
    const result = await scrub(input, { config });
    expect(result.replacements.map((x) => input.slice(x.sourceStart, x.sourceEnd))).toEqual([name]);
    expect(JSON.parse(result.output)).toEqual({
      message: event.replace(name, result.replacements[0]!.fake),
      level: "debug",
    });
  }
});

it("maps escaped values to their exact spans without changing adjacent keys or controls", async () => {
  const inner = 'msg full_name="zo\\u00eb nou" actor="luz vea" label="Job Queue"';
  const input = JSON.stringify({ line: inner, ok: true });
  const result = await scrub(input, { config });
  expect(result.replacements.map((x) => input.slice(x.sourceStart, x.sourceEnd))).toEqual([
    "zo\\\\u00eb nou",
    "luz vea",
  ]);
  expect(JSON.parse(result.output).line).toMatch(
    /^msg full_name="[^"]+" actor="[^"]+" label="Job Queue"$/,
  );
  for (const clean of [
    'GET label="File History" ok=true',
    'change actor="Background Worker" phase="queued"',
  ]) {
    const message = JSON.stringify({ message: clean });
    expect((await scrub(message, { config })).output).toBe(message);
  }
});
