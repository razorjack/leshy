import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { detect, scrub } from "../src/core/engine.ts";
import { unstyled } from "../src/core/detect/terminal.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();
const red = "\x1b[1;31m";
const reset = "\x1b[0m";
const color = (value: string) => red + value + reset;

it("preserves styled keys and resets while finding their values in the source", async () => {
  const text = "Lina Berg";
  const plain = await scrub("full_name=" + text, { config });
  const fake = plain.replacements[0]!.fake;
  for (const [prefix, suffix] of [
    ["⚙ " + color("full_name") + "=", "\r\nok"],
    ["🔔 full_name=" + red, reset + "\n"],
    ['{"full_name":"' + red, reset + '"}'],
    ["full_name=\x1b[38;2;14;159;100m", "\x1b[m"],
    ["full_name=\x1b[38:2::14:159:100m", "\x1b[39m"],
  ] as const) {
    const input = prefix + text + suffix;
    const out = await scrub(input, { config });
    expect(out.output).toBe(prefix + fake + suffix);
    expect(out.replacements).toMatchObject([
      {
        sourceStart: prefix.length,
        sourceEnd: prefix.length + text.length,
        start: prefix.length,
        end: prefix.length + fake.length,
      },
    ]);
    expect((await scrub(input, { config: resolveConfig({}, { keep: [text] }) })).output).toBe(
      input,
    );
  }
});

it("derives the same identity across internal resets, retaining the terminal state afterward", async () => {
  for (const [key, first, last] of [
    ["full_name", "Marta", " Viera"],
    ["email", "amanda", "@spring.test"],
    ["user", "daisy", "lark87"],
    ["phone", "+48 601", " 234 567"],
  ] as const) {
    const value = first + reset + last;
    const input = key + "=" + red + value + "\r\n" + key + "=" + first + last;
    const spans = await detect(input, { config });
    expect(spans.map((span) => span.text)).toEqual([value, first + last]);
    for (const span of spans) expect(input.slice(span.start, span.end)).toBe(span.text);
    const out = await scrub(input, { config });
    const fake = out.replacements[1]!.fake;
    expect(out.output).toBe(key + "=" + color(fake) + "\r\n" + key + "=" + fake);
    expect(out).toEqual(await scrub(input, { config }));
    const kept = await scrub(input, { config: resolveConfig({}, { keep: [value] }) });
    expect(kept.output.startsWith(key + "=" + red + value + "\r\n")).toBe(true);
    expect(kept.output.endsWith(first + last)).toBe(false);
  }
});

it("drops a reset tagged as a name while keeping unrelated model-only evidence", async () => {
  const input = color("status") + "=pending\nnote: Ayla Roan";
  const hit = (text: string): Span => ({
    start: input.indexOf(text),
    end: input.indexOf(text) + text.length,
    text,
    detector: "person",
    type: "person",
    source: "semantic",
    score: 0.99,
  });
  const calls: string[] = [];
  const out = await scrub(input, {
    config,
    semantic: async (source) => {
      calls.push(source);
      return [hit("0m="), hit("Ayla Roan")];
    },
  });
  expect(calls).toEqual([input]);
  expect(out.output.startsWith(color("status") + "=pending\nnote: ")).toBe(true);
  expect(out.output).not.toContain("Ayla Roan");
});

const predictAcrossReset = async (input: string) => {
  const start = input.indexOf(reset) + reset.length - 1;
  const end = input.indexOf(" ", start);
  const hit: Span = {
    start,
    end,
    text: input.slice(start, end),
    detector: "org",
    type: "org",
    source: "semantic",
    score: 0.91,
  };
  return scrub(input, { config, semantic: async () => [hit] });
};

it("keeps the equals sign when a company rule leaves only a separator from a prediction", async () => {
  const prefix = color("company") + "=";
  const input = prefix + "Meadow Ridge Ltd";
  const rules = await scrub(input, { config });
  expect(rules.replacements).toMatchObject([
    { sourceStart: prefix.length, sourceEnd: input.length, type: "org" },
  ]);
  expect(await predictAcrossReset(input)).toEqual(rules);
});

it("keeps an assignment inside a secret and leaves wider model spans intact", async () => {
  const field = color("Aster") + "=Labs";
  const input = field + " pending";
  expect((await predictAcrossReset(input)).replacements).toMatchObject([
    { sourceStart: input.indexOf("="), sourceEnd: field.length, type: "org" },
  ]);
  const nested = "password:\n  " + input;
  expect((await predictAcrossReset(nested)).replacements).toMatchObject([
    { sourceStart: nested.indexOf("Aster"), sourceEnd: nested.indexOf(" pending"), type: "secret" },
  ]);
});

it("distinguishes a colored service from a contractor named elsewhere", async () => {
  const role = "reviewer: Sync Worker";
  expect((await scrub(color("reviewer") + ": Sync Worker", { config })).replacements).toEqual([]);
  const input = '{"company":"' + color("Sync Worker Ltd") + '"}\n' + role;
  const out = await scrub(input, { config });
  expect(out.output).not.toContain("Sync Worker");
  expect(out.output).toContain(red);
  expect(out.output).toContain(reset);
});

it("respects manual selections, disabled detectors and validated identifiers", async () => {
  const input = color("id") + "=44051401359";
  expect((await scrub(input, { config })).output).not.toContain("44051401359");
  const kept = resolveConfig({}, { keep: ["44051401359"] });
  expect((await scrub(input, { config: kept })).output).toBe(input);
  const mailbox = color("email") + "=mira@stone.test";
  const off = resolveConfig({ disable: ["email"] });
  expect((await scrub(mailbox, { config: off })).output).toBe(mailbox);
  const manual = resolveConfig({}, { redact: ["Build Worker"] });
  const actor = await scrub("actor=" + color("Build Worker"), { config: manual });
  expect(actor.output).toMatch(/^actor=.+redacted_[a-z0-9]+/);
  expect(actor.output.endsWith(reset)).toBe(true);
});

it("leaves non-style sequences and long numeric data in the scanner input", () => {
  for (const text of [
    "\x1b[2J",
    "\x1b[?25l",
    "\x1b[44051401359m",
    "\x1b]8;;https://demo.test\x07",
    "\\u001b[0m",
    "\x1b[31",
  ]) {
    expect(unstyled(text)).toBe(text);
  }
});

it("keeps a colored contractor visible to the repeat detector even across a separate record", async () => {
  const input = '{"company":"' + color("Sync Worker") + '"}\n<reviewer>Sync  Worker</reviewer>';
  const result = await scrub(input, { config });
  expect(
    result.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd)),
  ).toEqual(["Sync Worker", "Sync  Worker"]);
});

it("preserves styled fake mailboxes on a second pass", async () => {
  const result = await scrub("email=" + color("amanda") + "@spring.test", { config });
  expect(result.output).toContain(".example");
  expect((await scrub(result.output, { config })).output).toBe(result.output);
});

it("keeps qualified syntax when a color hides a SQL or queue prefix", async () => {
  for (const statement of [
    "SELECT address::text, id FROM directory WHERE id = 408",
    "select count(phone::integer) from entries",
    "SELECT u.name::varchar(42) AS label FROM users u",
    "Enqueued Email::Batch::RetryJob (Job ID: 098-408)",
  ]) {
    const input = color(statement) + '\nfull_name: "Mira Woods"';
    const out = await scrub(input, { config });
    expect(out.output.startsWith(color(statement) + '\nfull_name: "')).toBe(true);
    expect(out.output).not.toContain("Mira Woods");
  }
});

it("resumes after the reset at a call boundary and protects its arguments", async () => {
  const symbol = color("trace: Token::Loader.run");
  for (const prefix of ["", "id: 42, "]) {
    const input = symbol + "(" + prefix + 'token: "lake7mud", id: 44051401359)';
    const out = await scrub(input, { config });
    expect(out.output.startsWith(symbol + "(" + prefix + 'token: "')).toBe(true);
    expect(out.output).not.toContain("lake7mud");
    expect(out.output).not.toContain("44051401359");
  }
});

it("keeps key evidence for ambiguous double colons and numeric call arguments", async () => {
  for (const [statement, sensitive] of [
    ["name::Smith", "Smith"],
    ["token::cove5pine", "cove5pine"],
    ["return Token::varchar(123456);", "123456"],
    ["return Password::Client::submit(oak726);", "oak726"],
  ] as const) {
    const out = await scrub(color(statement), { config });
    expect(out.output).not.toContain(sensitive);
  }
  const input = color("SELECT address::text, id FROM users");
  const manual = resolveConfig({}, { redact: [":text"] });
  expect((await scrub(input, { config: manual })).output).not.toContain(":text");
});
