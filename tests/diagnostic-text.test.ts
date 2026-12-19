import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

const config = resolveConfig();
it("keeps the fixed word in Git output while following the surname in a ref and in prose", async () => {
  const input = [
    "On branch Branch",
    "Switched to a new branch 'Branch'",
    'full_name="Nina Branch"',
    "Please ask Branch about this.",
  ].join("\r\n");
  const { output } = await scrub(input, { config });
  expect(output).toBe(
    [
      "On branch Kuhn",
      "Switched to a new branch 'Kuhn'",
      'full_name="Muriel Kuhn"',
      "Please ask Kuhn about this.",
    ].join("\r\n"),
  );
});

it("distinguishes a property name from the fixed text describing it", async () => {
  const message = "TypeError: Cannot read properties of undefined (reading 'Reading')";
  const input = 'full_name="Nina Reading"\n' + message;
  const { output } = await scrub(input, { config });
  expect(output).toBe('full_name="Kaleb Kemmer"\n' + message.replace("'Reading'", "'Kemmer'"));
});

it("limits suppression to propagated parts of names in matching diagnostics", async () => {
  const input = 'On branch main\nfull_name="Nina Branch"\nContact branch today.';
  const { output } = await scrub(input, { config });
  expect(output).toBe('On branch main\nfull_name="Muriel Kuhn"\nContact kuhn today.');
  const manual = await scrub(input, { config: resolveConfig({}, { redact: ["branch"] }) });
  expect(manual.output).not.toContain("On branch main");
});

it("can leave the literal word in place even if the variable is exactly the same string", async () => {
  const input = 'On branch branch\nfull_name="Nina Branch"';
  const { output, replacements } = await scrub(input, { config });
  expect(output).toBe('On branch kuhn\nfull_name="Muriel Kuhn"');
  expect(replacements.map((span) => span.sourceStart)).toEqual([
    input.lastIndexOf("branch"),
    input.indexOf("Nina"),
  ]);
});
