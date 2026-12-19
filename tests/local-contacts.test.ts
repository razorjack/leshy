import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

const config = resolveConfig();
const remote = 'full_name="Nora Reyes"';
const local = 'full_name="Clara Reyes"';
const message = "Please tell Reyes to call us back.";

it("uses the only matching declaration in the paragraph in either record order", async () => {
  const record = local + "\r\n" + message;
  for (const parts of [
    [remote, record],
    [record, remote],
  ]) {
    const input = parts.join("\r\n \r\n");
    const { output } = await scrub(input, { config });
    expect(output).toContain('full_name="Rex Keeling"\r\nPlease tell Keeling to call us back.');
    expect(output).toContain('full_name="Andres Sanford"');
  }
});

it("prefers an unambiguous owner on the same line even when the reference comes first", async () => {
  const input = remote + '\ncomment="Thanks, Reyes!" ' + local;
  expect((await scrub(input, { config })).output).toBe(
    'full_name="Andres Sanford"\ncomment="Thanks, Keeling!" full_name="Rex Keeling"',
  );
});

it("retains the existing resolution if the paragraph itself is ambiguous", async () => {
  const input = remote + "\n" + local + "\nThanks, Reyes!";
  expect((await scrub(input, { config })).output).toBe(
    'full_name="Andres Sanford"\nfull_name="Rex Keeling"\nThanks, Sanford!',
  );
});

it("uses a matching name rule to link an independently detected person", async () => {
  const input = remote + '\n\nfull_name="Nora Rico"\nThanks, Nora!';
  const start = input.lastIndexOf("Nora");
  const semantic = async () => [
    {
      start,
      end: start + 4,
      text: "Nora",
      source: "semantic" as const,
      score: 0.99,
      type: "person" as const,
      detector: "person",
    },
  ];
  const result = await scrub(input, { config, semantic });
  expect(result.output).toBe(
    'full_name="Andres Sanford"\n\nfull_name="Taurean Von"\nThanks, Taurean!',
  );
});

it("leaves a model-only Admin prediction independent of the person field", async () => {
  const input = 'full_name="Ada Admin"\nNotify Admin about changes.';
  const start = input.lastIndexOf("Admin");
  const semantic = async () => [
    {
      start,
      end: start + 5,
      text: "Admin",
      source: "semantic" as const,
      score: 0.99,
      type: "person" as const,
      detector: "person",
    },
  ];
  const { replacements } = await scrub(input, { config, semantic });
  expect(replacements).toHaveLength(2);
  expect(replacements[1]!.fake).not.toBe(replacements[0]!.fake.split(" ")[1]);
});
