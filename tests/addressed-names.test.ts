import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

const config = resolveConfig();

it("links a declared first name on either side of the field but keeps ordinary verbs", async () => {
  const input = 'Thanks, Will!\nfull_name="Will Turner"\nCan you contact Will?\nWill this retry?';
  const { output } = await scrub(input, { config });
  expect(output).toBe(
    'Thanks, Katie!\nfull_name="Katie Kozey"\nCan you contact Katie?\nWill this retry?',
  );
});

it("distinguishes a direct reference from a month and a button", async () => {
  const input =
    'full_name="May Green"\r\nPlease ask May about this.\r\nWaiting for May to end.\r\nbutton="May"';
  const { output } = await scrub(input, { config });
  expect(output).toBe(
    'full_name="Aaron Ferry"\r\nPlease ask Aaron about this.\r\nWaiting for May to end.\r\nbutton="May"',
  );
});

it("requires a matching declaration, a capitalized whole word and conversational context", async () => {
  const message =
    "Thanks, Will!\nPlease ask may about this.\nPlease contact May Support.\nAsk May.run()";
  const input = 'full_name="May Green"\n' + message;
  expect((await scrub(input, { config })).output).toBe('full_name="Aaron Ferry"\n' + message);
  expect((await scrub("Thanks, May!", { config })).output).toBe("Thanks, May!");
});

it("does not attribute an ambiguous reference to the first of two different people", async () => {
  for (const order of [
    ["May Green", "May King"],
    ["May King", "May Green"],
  ]) {
    const input = order.map((name) => 'full_name="' + name + '"').join("\n") + "\nThanks, May!";
    const { output } = await scrub(input, { config });
    expect(output.split("\n").at(-1)).toBe("Thanks, Rhianna!");
  }
  const input = 'Thanks, May!\nfull_name="May Green"\nfull_name="MAY GREEN"';
  expect((await scrub(input, { config })).output).toBe(
    'Thanks, Aaron!\nfull_name="Aaron Ferry"\nfull_name="AARON FERRY"',
  );
});
