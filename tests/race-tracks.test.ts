import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";
import type { Candidate } from "../scripts/race/pipeline.ts";
import { candidate as gliner } from "../scripts/race/tracks/gliner.ts";
import { candidate as nym } from "../scripts/race/tracks/nym.ts";
import { candidate as union } from "../scripts/race/tracks/union.ts";
import { candidate as cascade } from "../scripts/race/tracks/cascade.ts";

const tracks = { gliner, nym, union, cascade };
const run = async (
  candidate: Candidate,
  input: string,
  primary: Span[] = [],
  secondary: Span[] = [],
) => {
  const pipeline = candidate.build(candidate.defaults);
  return scrub(input, {
    config: pipeline.config,
    semantic: async () =>
      pipeline.select(input, (model) => (model === "gliner" ? primary : secondary)),
  });
};
const prediction = (input: string, text: string, type = "person", score = 0.8): Span => {
  const start = input.indexOf(text);
  if (start < 0) throw new Error("Missing prediction");
  return { type, text, detector: type, source: "semantic", start, end: start + text.length, score };
};
const replaced = (result: Awaited<ReturnType<typeof run>>, input: string) =>
  result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd));

for (const [track, candidate] of Object.entries(tracks)) {
  it(
    track + " protects quoted identities in exception arguments without changing the stack frame",
    async () => {
      const input = `RefundFailed(404, "Amelia O'Neill", 'Rosen GmbH')\n  File "billing.py", line 79`;
      const result = await run(candidate, input);
      expect(replaced(result, input)).toEqual(["Amelia O'Neill", "Rosen GmbH"]);
      expect(result.output).toContain('File "billing.py", line 79');
      const control = "assertEquals('Invalid State', 'Access Denied')\nat Example.run (lib.ts:5:4)";
      expect((await run(candidate, control)).output).toBe(control);
    },
  );
  it(track + " distinguishes a paired partnership from a hyphenated status", async () => {
    const row = "issue('Emily Ward', 'Kühn-Beck')";
    expect(replaced(await run(candidate, row), row)).toEqual(["Emily Ward", "Kühn-Beck"]);
    const control = "print('Read-Only', 'Account Settings')";
    expect((await run(candidate, control)).output).toBe(control);
  });
}

for (const [track, candidate] of Object.entries({ gliner, union, cascade })) {
  it(track + " leaves JSON escapes outside a prediction at either boundary", async () => {
    const input = JSON.stringify({ message: "Trace\nNadja Meier\tqueued" });
    const result = await run(candidate, input, [prediction(input, "nNadja Meier\\")]);
    expect(replaced(result, input)).toEqual(["Nadja Meier"]);
    expect(JSON.parse(result.output).message).toMatch(/^Trace\n[^\t]+\tqueued$/);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " recognizes unfamiliar names with nearby company and stack evidence", async () => {
    const row = "ShipmentFailure('Liên Trần', 'Góra S.A.')\n  File \"send.py\", line 12";
    expect(replaced(await run(candidate, row), row)).toEqual(["Liên Trần", "Góra S.A."]);
  });
  it(track + " keeps angle-bracket markup while redacting repeated chat speakers", async () => {
    const row = "[08:31] <Aïda Ríos> OK\n<service> done\n<Aïda Ríos> thanks";
    expect(replaced(await run(candidate, row), row)).toEqual(["Aïda Ríos", "Aïda Ríos"]);
    const control = "<div hidden> Offline</div>\n<button disabled> Go</button>";
    expect((await run(candidate, control)).output).toBe(control);
  });
  it(track + " keeps mailbox delimiters and ignores action labels", async () => {
    const input = '"Doğa Tunç" <returns@dispatch.test>';
    expect(replaced(await run(candidate, input), input)).toEqual([
      "Doğa Tunç",
      "returns@dispatch.test",
    ]);
    const control = "Send details to <updates@dispatch.test>";
    expect(replaced(await run(candidate, control), control)).toEqual(["updates@dispatch.test"]);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " distinguishes a component label from personal and business fields", async () => {
    const value = "Network Dispatcher";
    const input = JSON.stringify({ displayName: value });
    const span = prediction(input, value, "org");
    expect((await run(candidate, input, [span], [span])).output).toBe(input);
    for (const key of ["company", "full_name"]) {
      const named = JSON.stringify({ [key]: value });
      expect(replaced(await run(candidate, named), named)).toEqual([value]);
    }
  });
  it(track + " handles a mail link without eating an action label", async () => {
    const label = "[maël dịp](mailto:a@returns.test)";
    const action = "[Send details](mailto:a@returns.test)";
    expect(replaced(await run(candidate, label), label)).toContain("maël dịp");
    expect((await run(candidate, action)).output).toContain("[Send details]");
  });
}
for (const [track, candidate] of Object.entries({ gliner, union, cascade })) {
  it(track + " preserves enum values and request methods", async () => {
    const row = "status='QUEUED' GET /audit";
    const guesses = [prediction(row, "QUEUE", "org"), prediction(row, "GET", "person")];
    expect((await run(candidate, row, guesses)).output).toBe(row);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " recognizes lower-case human contacts with nonstandard spacing", async () => {
    const table = "row\tcontact\n17\tmaël   ngô";
    expect(replaced(await run(candidate, table), table)).toContain("maël   ngô");
    const control = "row\tcontact\n17\tservice desk";
    expect((await run(candidate, control)).output).toBe(control);
  });
  it(track + " reads unfamiliar quoted fields without treating keys as names", async () => {
    const input = JSON.stringify({ "Amelia Ward": "elisabeth  baumann" });
    expect(replaced(await run(candidate, input), input)).toEqual(["elisabeth  baumann"]);
  });
  it(track + " retains column and directional separators within model spans", async () => {
    const input = "Maël Brun ; Selin Mutlu → Olga Leitner";
    const span = prediction(input, input);
    expect(replaced(await run(candidate, input, [span], [span]), input)).toEqual([
      "Maël Brun",
      "Selin Mutlu",
      "Olga Leitner",
    ]);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " protects assignments and keeps surrounding punctuation", async () => {
    const row = "Delegated to Thanh Ngô [Falk AG].";
    expect(replaced(await run(candidate, row), row)).toEqual(["Thanh Ngô", "Falk AG"]);
    const plain = "Assigned to Elisabeth Braun.";
    expect((await run(candidate, plain)).output).toMatch(/\.$/);
    const control = "Forwarded to Customer Service [DE].";
    expect((await run(candidate, control)).output).toBe(control);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " stops full names at the next field and recognizes directory contacts", async () => {
    const row = "customer_name=doğa tunç mode=auto";
    const result = await run(candidate, row);
    expect(replaced(result, row)).toEqual(["doğa tunç"]);
    expect(result.output).toMatch(/ mode=auto$/);
    const directory = "dn: cn=bảo phan,ou=billing";
    expect(replaced(await run(candidate, directory), directory)).toContain("bảo phan");
  });
  it(track + " keeps adjacent single-quoted company and person arguments separate", async () => {
    const row = "dispatch(9, 'Emily Stone', 'Wegner LLC')";
    expect(replaced(await run(candidate, row), row)).toEqual(["Emily Stone", "Wegner LLC"]);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " distinguishes a contact signature from its greeting", async () => {
    const contact = "Best regards\r\nHà Trần\r\nWestufer GmbH\r\npress@dispatch.test";
    const result = await run(candidate, contact);
    expect(replaced(result, contact)).toContain("Hà Trần");
    expect(result.output).toMatch(/^Best regards\r\n/);
    const greeting = "Kind regards\nRaven Ltd\nnews@dispatch.test";
    expect((await run(candidate, greeting)).output).toMatch(/^Kind regards\n/);
  });
}

for (const [track, candidate] of Object.entries({ gliner, union, cascade })) {
  it(
    track + " trims stack headings but keeps the sensitive portion of the prediction",
    async () => {
      const row = "Unhandled Promise Rejection: Penny Rivera";
      const guess = prediction(row, "Promise Rejection: Penny Rivera");
      expect(replaced(await run(candidate, row, [guess]), row)).toEqual(["Penny Rivera"]);
      const diff = "@@ -249,10 +412,13 @@";
      expect((await run(candidate, diff, [prediction(diff, "-249,10", "address")])).output).toBe(
        diff,
      );
      const trace = JSON.stringify({ error: "Failed\n    at Cart.save (dir/store.ts:5:13)" });
      expect((await run(candidate, trace, [prediction(trace, "Cart", "org")])).output).toBe(trace);
    },
  );
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(track + " preserves transfer direction and adjacent technical text", async () => {
    const parties = "Raven GmbH → Elisabeth Baumann";
    const result = await run(candidate, parties);
    expect(replaced(result, parties)).toEqual(["Raven GmbH", "Elisabeth Baumann"]);
    expect(result.output).toContain(" → ");
    const status = "Replay Queue → Failure Report";
    expect((await run(candidate, status)).output).toBe(status);
  });
}

for (const [track, candidate] of Object.entries(tracks)) {
  it(
    track + " preserves technical transitions, rotations and markup even without closing tags",
    async () => {
      for (const control of [
        '{"before":"Read-Only","after":"All Permissions"}',
        "on-call=Round Robin",
        "<button disabled> Continue\n<option selected> Choice",
      ]) {
        expect((await run(candidate, control)).output).toBe(control);
      }
      const automated = "Test Automation sent alerts to alerts@relay.test";
      expect((await run(candidate, automated)).output).toMatch(/^Test Automation sent alerts to /);
    },
  );
  it(track + " keeps personal transfers and message senders covered", async () => {
    const transfer = JSON.stringify({
      update: JSON.stringify({ before: "Nhi Hoàng", after: "Fern GmbH" }),
    });
    expect(replaced(await run(candidate, transfer), transfer)).toEqual(["Nhi Hoàng", "Fern GmbH"]);
    const message = "> Điều Trần wrote to a@dispatch.test";
    expect(replaced(await run(candidate, message), message)).toContain("Điều Trần");
  });
  it(track + " preserves an explicit address prompt", async () => {
    const row = "Previous address → 51 Eastbrook Rd";
    const guess = prediction(row, "Previous address", "address");
    expect((await run(candidate, row, [guess], [guess])).output).toMatch(/^Previous address → /);
  });
}

for (const [track, candidate] of Object.entries({ gliner, union, cascade })) {
  it(track + " preserves the instruction before a display name and mailbox", async () => {
    const row = "Invalid: Contact Hà Lê <dispatch@office.test>";
    const guess = prediction(row, "Contact Hà Lê");
    const result = await run(candidate, row, [guess]);
    expect(result.output).toMatch(/^Invalid: Contact /);
    expect(replaced(result, row)).toContain("Hà Lê");
    const other = "Contact Jane <pending>";
    expect(
      replaced(await run(candidate, other, [prediction(other, "Contact Jane")]), other),
    ).toContain("Contact Jane");
  });
}
for (const [track, candidate] of Object.entries(tracks)) {
  it(
    track + " covers unfamiliar nested transfer names paired with a hyphenated business",
    async () => {
      const row = 'from { name: "Brandt-Heinz" } to { name: "diệp ngô" }';
      expect(replaced(await run(candidate, row), row)).toEqual(["Brandt-Heinz", "diệp ngô"]);
    },
  );
}

it("Nym stops literal names before the next form parameter", async () => {
  const row = "id=77&recipient=đặng aït ali&lang=de";
  const result = await run(nym, row);
  expect(replaced(result, row)).toContain("đặng aït ali");
  expect(result.output).toMatch(/&lang=de$/);
  const control = "id=77&recipient=Support Desk&lang=de";
  expect((await run(nym, control)).output).toBe(control);
});

it("Nym recognizes a contact separated from a mailbox by a group name", async () => {
  const row = "(Hà Ngô ; Alpine Group ; team@dispatch.test)";
  expect(replaced(await run(nym, row), row)).toContain("Hà Ngô");
});
it("GLiNER retains affiliation evidence across multi-part company suffixes", async () => {
  const row = "mai phan arbeitet bei Förster GmbH & Co. KG.";
  expect(replaced(await run(gliner, row), row)).toEqual(["mai phan", "Förster GmbH & Co. KG"]);
  const request = "Please contact elisabeth meier (Greene LLC)";
  expect(replaced(await run(gliner, request), request)).toEqual(["elisabeth meier", "Greene LLC"]);
  const other = "Please contact Support Desk (weekday hours)";
  expect((await run(gliner, other)).output).toBe(other);
});

it("the cascade requests a second opinion for weak predictions next to a confident person", () => {
  const pipeline = cascade.build(cascade.defaults);
  const input = "Hélène Noël from Oak Fields";
  const person = prediction(input, "Hélène Noël", "person", 0.96);
  const address = prediction(input, "Oak Fields", "address", 0.35);
  const fallback = prediction(input, "Oak Fields", "org", 0.85);
  const select = (score: number) => {
    const calls: string[] = [];
    const spans = pipeline.select(input, (model) => {
      calls.push(model);
      return model === "gliner" ? [person, { ...address, score }] : [fallback];
    });
    return { calls, spans };
  };
  expect(select(0.34)).toEqual({ calls: ["gliner"], spans: [person] });
  expect(select(0.35)).toEqual({ calls: ["gliner", "nym"], spans: [person, address, fallback] });
  expect(select(0.45).calls).toEqual(["gliner"]);
});

it("the union filters weak GLiNER addresses independently of person scores", () => {
  const pipeline = union.build(union.defaults);
  const input = "Ada Moss in Lake City";
  const person = prediction(input, "Ada Moss", "person", 0.33);
  const address = prediction(input, "Lake City", "address", 0.34);
  const select = (score: number) =>
    pipeline.select(input, (model) => (model === "gliner" ? [person, { ...address, score }] : []));
  expect(select(0.34)).toEqual([person]);
  expect(select(0.35)).toEqual([person, { ...address, score: 0.35 }]);
});

it("the union can replace an isolated organization that both single models leave alone", async () => {
  const text = "Nordhaven";
  const input = JSON.stringify({ value: text });
  const weak = prediction(input, text, "org", 0.42);
  expect((await run(gliner, input, [weak])).output).toBe(input);
  expect((await run(nym, input)).output).toBe(input);
  expect(replaced(await run(union, input, [weak]), input)).toEqual([text]);
});
