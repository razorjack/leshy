import { describe, expect, it } from "vite-plus/test";
import { diagnosticRanges } from "../src/core/detect/diagnostics.ts";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";
import type { Span } from "../src/core/types.ts";

const config = resolveConfig();

/** Stands in for the model: tags each given text wherever it first occurs. */
const tagging =
  (type: string, ...texts: string[]) =>
  (input: string): Promise<Span[]> =>
    Promise.resolve(
      texts.map((text) => {
        const start = input.indexOf(text);
        if (start < 0) throw new Error("Text not in input: " + text);
        const end = start + text.length;
        return { start, end, text, type, detector: type, source: "semantic", score: 0.9 };
      }),
    );

const scrubbed = async (input: string, type: string, ...texts: string[]): Promise<string> =>
  (await scrub(input, { config, semantic: tagging(type, ...texts) })).output;

describe("model spans next to structure", () => {
  it("never joins two lines", async () => {
    const input = "report;owner\n42;Anna Nowak;open";
    const output = await scrubbed(input, "person", "owner\n42;Anna Nowak");
    expect(output.split("\n")).toHaveLength(2);
    expect(output).toMatch(/\n.*;open$/);
    expect(output).not.toContain("Anna");
  });

  it("does not glue neighbouring names across a line break", async () => {
    const output = await scrubbed("Anna Nowak\nPiotr Wrona", "person", "Anna Nowak", "Piotr Wrona");
    expect(output.split("\n")).toHaveLength(2);
  });

  it("keeps the value covered when the span also touches its key", async () => {
    const input = '{"handled by": "x", "reviewer": "Anna Nowak"}';
    const output = await scrubbed(input, "person", 'reviewer": "Anna Nowak');
    expect(output).toMatch(/^\{"handled by": "x", "reviewer": "[^"]+"\}$/);
    expect(output).not.toContain("Anna Nowak");
  });
});

describe("model spans on program text", () => {
  const noise: Array<[string, string, string]> = [
    ["Processed by OrderService in 12 ms", "org", "OrderService"],
    ["Error connecting to Redis (refused)", "org", "Redis"],
    ["    at OrderList.render (/app/src/OrderList.tsx:42:13)", "org", "OrderList"],
    ["column users.foo does not exist", "person", "foo"],
    ["pod web-6d4cf56db6-xk2lp restarted", "address", "web-6d4cf56db6-xk2lp"],
    ["zone Europe/Warsaw selected", "address", "Europe/Warsaw"],
  ];
  for (const [input, type, text] of noise) {
    it(`leaves ${text} alone`, async () => {
      expect(await scrubbed(input, type, text)).toBe(input);
    });
  }

  it("still replaces names that only resemble code", async () => {
    for (const [type, text] of [
      ["person", "DeShawn McDonald"],
      ["person", "MacArthur"],
      ["org", "WrzosTech"],
      ["org", "Banaś / Malinowski"],
    ] as const) {
      expect(await scrubbed(`handled for ${text} today`, type, text)).not.toContain(text);
    }
  });
});

describe("weak model guesses", () => {
  const guess = (input: string, text: string, type: string, score: number): Span => {
    const start = input.indexOf(text);
    const end = start + text.length;
    return { start, end, text, type, detector: type, source: "semantic", score };
  };
  const outputOf = async (input: string, ...spans: Span[]): Promise<string> =>
    (await scrub(input, { config, semantic: () => Promise.resolve(spans) })).output;

  it("need a confident neighbour", async () => {
    const alone = "Consumer rebalancing";
    expect(await outputOf(alone, guess(alone, "Consumer", "org", 0.4))).toBe(alone);

    const beside = "kontakt z Krystian Wrzos, Koper s.c.";
    const output = await outputOf(
      beside,
      guess(beside, "Krystian Wrzos", "person", 0.9),
      guess(beside, "Koper s.c.", "org", 0.4),
    );
    expect(output).not.toContain("Koper");
  });

  it("follow explicitly configured thresholds instead", async () => {
    const input = "Consumer rebalancing";
    const semantic = () => Promise.resolve([guess(input, "Consumer", "org", 0.4)]);
    const custom = resolveConfig({ semantic: { thresholds: { org: 0.3 } } });
    expect((await scrub(input, { config: custom, semantic })).output).not.toContain("Consumer");
  });
});

describe("model spans around a speaker", () => {
  it("leave the message readable and still cover a name in it", async () => {
    expect(await scrubbed("Piotr: hej", "person", "Piotr: hej")).toMatch(/^\p{L}+: hej$/u);
    expect(await scrubbed("Maria: ok\nKasia: cześć", "person", "cześć")).toMatch(/: cześć$/);
    expect(await scrubbed("Piotr: Siobhán left", "person", "Siobhán")).not.toContain("Siobhán");
    expect(await scrubbed("Piotr: Siobhán", "person", "Piotr: Siobhán")).not.toContain("Siobhán");
  });
});

it("does not spread a doubtful guess on an ordinary word", async () => {
  const input = "the warehouse called, warehouse closed";
  const start = input.indexOf("warehouse");
  const span: Span = {
    start,
    end: start + 9,
    text: "warehouse",
    type: "org",
    detector: "org",
    source: "semantic",
    score: 0.6,
  };
  const { output } = await scrub(input, { config, semantic: () => Promise.resolve([span]) });
  expect(output).toMatch(/, warehouse closed$/);
});

describe("semantic predictions at JSON escape boundaries", () => {
  it("keeps the neighboring escaped newline and tab intact", async () => {
    const input = JSON.stringify({ message: "log\nÉtienne Blanc\tok" });
    const output = await scrubbed(input, "person", "nÉtienne Blanc\\");
    expect(JSON.parse(output).message).toMatch(/^log\n[^\t]+\tok$/);
    expect(output).not.toContain("Blanc");
  });
  it("includes the full encoded character in a name", async () => {
    const input = '{"message":"\\u00c9tienne Blanc"}';
    const output = await scrubbed(input, "person", "c9tienne Blanc");
    expect(JSON.parse(output).message).not.toContain("Blanc");
    expect(output).not.toContain("\\u00");
  });
  it("does not mistake the letter after a literal backslash for an escape", async () => {
    const input = JSON.stringify({ note: "log\\nora weber" });
    const output = await scrubbed(input, "person", "nora weber");
    expect(JSON.parse(output).note).toMatch(/^log\\/);
    expect(JSON.parse(output).note).not.toMatch(/^log\\nora/);
    expect(output).not.toContain("weber");
  });
});

describe("exception headings and serialized frames", () => {
  it("trims a heading without losing the payload in the same prediction", async () => {
    const input = "Unhandled Promise Rejection: Marie Fournier";
    const output = await scrubbed(input, "person", "Promise Rejection: Marie Fournier");
    expect(output).toMatch(/^Unhandled Promise Rejection: /);
    expect(output).not.toContain("Fournier");
  });

  it("keeps an escaped JS frame symbol and scrubs names in its path", async () => {
    const input = JSON.stringify({
      error: "failure\r\n\tat async Ledger.save (/Users/Mariko/app.js:7:2)",
    });
    const output = await scrubbed(input, "person", "Ledger", "Mariko");
    expect(JSON.parse(output).error).toContain("\r\n\tat async Ledger.save (/Users/");
    expect(output).not.toContain("Mariko");
  });

  it("does not suppress ambiguous phrases outside stack syntax", async () => {
    const input = JSON.stringify({
      note: "at Ledger (Mariko)\n  at Angela (customer)",
      company: "Promise Rejection",
    });
    const output = await scrubbed(input, "org", "Ledger", "Angela", "Promise Rejection");
    for (const text of ["Ledger", "Angela", "Promise Rejection"])
      expect(output).not.toContain(text);
  });
});

describe("stack frame arguments", () => {
  it.each([
    "Failure(403, 'amélie durand', 'Tivoli Industries')",
    'app.reject("amélie durand", "Tivoli Industries")',
    "  at dispatch.send(42, amélie durand, Tivoli Industries)",
  ])("redacts values inside %s", async (input) => {
    const output = await scrubbed(input, "org", "amélie durand", "Tivoli Industries");
    expect(output).not.toContain("durand");
    expect(output).not.toContain("Tivoli");
    expect(output.split("(")[0]).toBe(input.split("(")[0]);
  });
  it("preserves Go and JVM stack syntax", async () => {
    const input =
      "server.Run({0x1234, 0x7?}, ...)\n    at runtime.Parser.invoke(Unknown Source)\n    at Ledger.save(Ledger.java:87)";
    expect(
      await scrubbed(input, "person", "server.Run", "Parser", "Unknown Source", "Ledger"),
    ).toBe(input);
  });
});

it("keeps qualified .NET methods without suppressing their arguments", async () => {
  const input = "   at Library.Readers.Fetch[T](41, Jamie Duncan)";
  const output = await scrubbed(input, "person", "Library.Readers", "Jamie Duncan");
  expect(output).toMatch(/^   at Library.Readers.Fetch\[T\]\(41, /);
  expect(output).not.toContain("Duncan");
});

it("retains the closing delimiter when a prediction includes an argument quote", async () => {
  const input = "Reject(17, 'O'Connor Ltd.')\r\n";
  const output = await scrubbed(input, "org", "O'Connor Ltd.'");
  expect(output).toMatch(/^Reject\(17, '[^()]+?'\)\r\n$/);
  expect(output).not.toContain("Connor");
});

describe("human readable component labels", () => {
  it.each([
    ['{"displayName":"Connection Pool","type":"panel"}', "Connection Pool"],
    ['job { label: "Memory Monitor" }', "Memory"],
    ['service="Database Manager"', "Database Manager"],
    ["[901] FAIL Thread Scheduler > retries", "FAIL Thread Scheduler"],
    ["- Network Gateway\n+ added tests", "Gateway"],
  ])("recognizes program context even for partial model spans in %s", async (input, text) => {
    expect(await scrubbed(input, "person", text)).toBe(input);
  });

  it.each([
    '{"displayName":"Connection Pool","type":"user"}',
    '{"company":"Connection Pool","type":"widget"}',
    '{"displayName":"Connection Pool","type":"widget","email":"a@b.test"}',
    "contacted Connection Pool today",
    'label: "Connection Pool Industries"',
  ])("still protects a plausible company or person in %s", async (input) => {
    expect(await scrubbed(input, "org", "Connection Pool")).not.toContain("Connection Pool");
  });

  it("protects real names in UI metadata", async () => {
    const input = '{"displayName":"Olivia Broker","type":"widget"}';
    expect((await scrub(input, { config })).output).not.toContain("Olivia");
  });
});

it("does not borrow a widget type from a sibling object", async () => {
  const input = '[{"displayName":"Traffic Monitor"},{"type":"widget"}]';
  expect(await scrubbed(input, "org", "Traffic Monitor")).not.toContain("Traffic Monitor");
});

it("keeps a name in a test prefix covered", async () => {
  const input = "[Klara Bell] PASS Cache Controller > initializes";
  const output = await scrubbed(input, "person", "Klara Bell", "PASS Cache Controller");
  expect(output).not.toContain("Klara");
  expect(output).toContain("PASS Cache Controller");
});

describe("protocol tokens and enum fields", () => {
  it.each([
    ['{"kind":"SERVER","name":"GET /users"}', "SERVER", "GET"],
    ["UPDATE users SET status='QUEUED' WHERE id=19", "QUEUED' WHERE"],
    ["mode=READ_ONLY state=RUNNING", "READ", "RUNNING"],
  ])("ignores the known token in %s", async (input, ...values) => {
    expect(await scrubbed(input, "org", ...values)).toBe(input);
  });
  it("keeps the person in the path and the value beside a state", async () => {
    const input = "POST /users/Eleni\nstate=OPEN, Tobias Shaw";
    const output = await scrubbed(input, "person", "POST", "Eleni", "OPEN, Tobias Shaw");
    expect(output).toContain("POST /users/");
    expect(output).toContain("state=OPEN, ");
    expect(output).not.toContain("Eleni");
    expect(output).not.toContain("Tobias");
  });
  it.each([
    ['company="CLIENT"', "CLIENT"],
    ['state="OHIO"', "OHIO"],
    ['status="ACTIVE Media"', "ACTIVE"],
    ['kind="SERVER HOUSE"', "SERVER"],
  ])("does not suppress ambiguous text in %s", async (input, text) => {
    expect(await scrubbed(input, "org", text)).not.toContain(text);
  });
});

it("keeps a mailbox instruction outside the model and structural spans", async () => {
  for (const name of ["Luiza Flores", "sanam  patel", "ELENA ORTIZ"]) {
    const input = "Error: Contact " + name + " <a@example.test>";
    const output = await scrubbed(input, "person", "Contact " + name);
    expect(output).toMatch(/^Error: Contact [^<>]+ <[^>]+>$/);
    expect(output).not.toContain(name);
  }
});

it("retains a lowercase name beside a bracketed speaker, even in one prediction", async () => {
  const input = "<Elodie Joy> oskar lang activated\n<bot> Okay.";
  for (const span of ["oskar lang", "Elodie Joy> oskar lang"]) {
    const output = await scrubbed(input, "person", span);
    expect(output).not.toContain("oskar");
    expect(output).not.toContain("Joy");
    expect(output).toMatch(/^<[^>]+> [^<>]+ activated\n<bot> Okay\.$/);
  }
});

it("recognizes complete technical labels in code without hiding adjacent data", async () => {
  const input = 'create("Deployment Operator", "Priya Singh", "Request Failed")';
  const output = await scrubbed(input, "org", "Deployment", "Priya Singh", "Request Failed");
  expect(output).toMatch(/^create\("Deployment Operator", "[^"]+", "Request Failed"\)$/);
  expect(output).not.toContain("Priya");
  for (const value of ["Network Error Ltd", "Server Manager Tools"]) {
    expect(await scrubbed('process("' + value + '")', "org", value)).not.toContain(value);
  }
});

it("keeps the whole system label when a model picks out a token from a table cell", async () => {
  const input = "ref,author,company\n21,Engineering Manager,Mica Glass";
  const output = await scrubbed(input, "org", "Engineering", "Mica Glass");
  expect(output).toContain("21,Engineering Manager,");
  expect(output).not.toContain("Glass");
});

it("keeps operational mail labels without hiding a personal name or the address", async () => {
  for (const row of ['"Release Manager" <x@demo.test>', "[Release Manager](mailto:x@demo.test)"]) {
    const output = await scrubbed(row, "person", "Release");
    expect(output).toContain("Release Manager");
    expect(output).not.toContain("x@demo.test");
    expect(
      await scrubbed(row.replace("Release Manager", "Mei Tang"), "person", "Mei"),
    ).not.toContain("Tang");
  }
});

it("corroborates a weak organization prediction with its legal form", async () => {
  const redact = async (input: string) => {
    const semantic = async () =>
      (await tagging("org", input)(input)).map((span) => ({ ...span, score: 0.35 }));
    return (await scrub(input, { config, semantic })).output;
  };
  for (const company of [
    "Selva GmbH & Co. KG.",
    "Brisa S.L.",
    "Lune SARL",
    "Torf Sp. z o.o.",
    "Sol AG",
  ]) {
    expect(await redact(company)).not.toContain(company.split(" ")[0]);
  }
  for (const phrase of [
    "Trace",
    "Job kg",
    "Buffer 128 KB",
    "Load 20 KG",
    "Algo se",
    "lib.so",
    "Runtime Configuration",
  ]) {
    expect(await redact(phrase)).toBe(phrase);
  }
});

it("recognizes complete operational destinations within a handoff", async () => {
  const text = "Case transferred to Release Manager.";
  expect(await scrubbed(text, "person", "Release")).toBe(text);
  expect(await scrubbed("Case transferred to Mei Li.", "person", "transferred to Mei")).toMatch(
    /^Case transferred to [^.]+\.$/,
  );
});

it("retains a weak company match when a spurious adjacent person stops corroborating it", async () => {
  const input = "Mica GmbH & Co. KG. Neu zugewiesen an Yara Linn.";
  const semantic = async () => [
    ...(await tagging("org", "Mica GmbH & Co. KG.")(input)).map((span) => ({
      ...span,
      score: 0.43,
    })),
    ...(await tagging("person", "Neu")(input)),
  ];
  const result = await scrub(input, { config, semantic });
  expect(result.output).toContain("Neu zugewiesen an");
  expect(result.output).not.toContain("Mica");
  expect(result.output).not.toContain("Yara");
});

it("keeps transitions between values even when the model tags both at once", async () => {
  for (const arrow of [" → ", " <- ", " ↔ ", " -> ", " ⇒ ", "->", " <=> "]) {
    const text = "Mica s.r.o." + arrow + "Sia Yoon";
    const input = "🔧 " + text;
    const result = await scrub(input, { config, semantic: tagging("org", text) });
    expect(result.output).toContain(arrow);
    expect(
      result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd)),
    ).toEqual(["Mica s.r.o.", "Sia Yoon"]);
  }
});

it("recognizes complete interface labels in ambiguous slots and keeps adjacent names covered", async () => {
  for (const [label, part] of [
    ["Delete Account", "Account"],
    ["Browser Settings", "Browser"],
    ["Display Width", "Display"],
    ["Open Window", "Window"],
  ] as const) {
    const row = 'change("' + label + '", "An Mei")';
    const result = await scrubbed(row, "person", part, "An Mei");
    expect(result).toContain(label);
    expect(result).not.toContain("An Mei");
    const company = label + " Ventures";
    expect(await scrubbed('change("' + company + '")', "org", company)).not.toContain(company);
    expect(await scrubbed('company="' + label + '"', "org", label)).not.toContain(label);
  }
});

it("does not suppress a command inside a larger slash-separated field", async () => {
  const input = 'label="hira nawaz / Run Tests"';
  const semantic = async () =>
    (await tagging("org", "hira nawaz", "Run Tests")(input)).map((span, index) => ({
      ...span,
      score: index ? 0.8 : 0.43,
    }));
  expect((await scrub(input, { config, semantic })).output).not.toContain("hira nawaz");
});

it("retains paired menu actions even when a prediction crosses their delimiter", async () => {
  const input = "option: System Health [Import - Export]";
  expect(await scrubbed(input, "org", "System Health [Import")).toBe(input);
});

it("keeps a weak name and the exact slash beside a typed company", async () => {
  const input = 'label="hira nawaz / Talar S.L."';
  const semantic = async () =>
    (await tagging("org", "hira nawaz", "Talar S.L.")(input)).map((span, index) => ({
      ...span,
      score: index ? 0.8 : 0.39,
    }));
  const result = await scrub(input, { config, semantic });
  expect(result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd))).toEqual([
    "hira nawaz",
    "Talar S.L.",
  ]);
  expect(result.output).toContain(" / ");
});

it("aligns model boundaries using the final transport decoder offsets", async () => {
  const json = encodeURIComponent(JSON.stringify({ company: "Oak LLC", enabled: true }));
  const output = await scrubbed(json, "org", "22Oak", "20LLC");
  expect(JSON.parse(decodeURIComponent(output)).company).not.toContain("Oak");
  expect(output).toMatch(/%22company%22%3A%22[^"]+%22%2C%22enabled/);
  for (const space of ["%20", "%2520"]) {
    const query = "label=Arun" + space + "Bell&mode=view";
    const result = await scrubbed(query, "person", "Arun", space.slice(1) + "Bell");
    expect(result).toContain(space);
    expect(() => decodeURIComponent(result)).not.toThrow();
  }
});

it("keeps nested JSON and encoded multibyte names decodable after partial model tags", async () => {
  const text = JSON.stringify({ body: '{"note":"\\u00c9mile"}' });
  const output = await scrubbed(text, "person", "u00c9mile");
  expect(JSON.parse(JSON.parse(output).body).note).not.toContain("mile");
  const encoded = "note=%C3%89mile&ok=1";
  const value = await scrubbed(encoded, "person", "89mile");
  expect(decodeURIComponent(value)).not.toContain("Émile");
  expect(value).toMatch(/^note=[^&]+&ok=1$/);
});

it("maps complete decoded captions back to source ranges without suppressing adjacent customer data", async () => {
  const nested = JSON.stringify({ body: '{"label":"\\u004a\\u006fb Queue","full_name":"Mia Xu"}' });
  const output = await scrubbed(nested, "address", "u004a");
  const body = JSON.parse(JSON.parse(output).body);
  expect(body.label).toBe("Job Queue");
  expect(body.full_name).not.toContain("Mia");
  for (const caption of ["Job+Queue", "Job%20Queue", "Job%2520Queue"]) {
    const input = "?label=" + caption + "&state=retry";
    expect(await scrubbed(input, "org", "Job")).toBe(input);
  }
  expect(await scrubbed('label="Job Queue Trading"', "org", "Job Queue Trading")).not.toContain(
    "Trading",
  );
  expect(await scrubbed('company="Job Queue"', "org", "Job Queue")).not.toContain("Job Queue");
});

describe("semantic predictions spanning telemetry", () => {
  it("keeps the operation, machine identifier, state and duration", async () => {
    const row = "DEBUG flush cache_page status=ok duration=4.5ms";
    const input = row + "\r\nJasmin Tarek";
    const output = await scrubbed(input, "person", input);
    expect(output.startsWith(row + "\r\n")).toBe(true);
    expect(output).not.toContain("Tarek");
  });

  it("keeps a name between unrelated measurements covered", async () => {
    const input = "latency: 193 µs Noam Miller elapsed = 2 s";
    expect(await scrubbed(input, "org", input)).toMatch(
      /^latency: 193 µs (?!.*Miller).+ elapsed = 2 s$/,
    );
    const person = "TRACE sync Silas Moon result=OK";
    expect(await scrubbed(person, "person", person)).not.toContain("Silas");
  });
});

it("preserves complete processing roles without exempting company or person names", async () => {
  for (const row of [
    "submitted by Queue Dispatcher",
    "approved by Technical Support",
    "verarbeitet von Upload Agent",
    "przetworzone przez File Handler",
  ]) {
    expect(await scrubbed(row, "person", row)).toBe(row);
    expect(await scrubbed(row, "org", row.split(" ").at(-1)!)).toBe(row);
  }
  for (const name of ["File Handler Ltd.", "Lina Handler", "Cloud Archer"]) {
    const input = "processed by " + name;
    expect(await scrubbed(input, "org", name)).not.toContain(name);
  }
});

it("keeps the delimiters around an affiliation when a prediction crosses them", async () => {
  const input = "Kontakt z Amira Vega (Góra SKA)";
  const output = await scrubbed(input, "org", "Góra SKA)");
  expect(output).toMatch(/^Kontakt z .+ \(.+\)$/);
  expect(output).not.toContain("Vega");
  expect(output).not.toContain("Góra");
});

it("does not suppress model evidence for an unfamiliar actor that ends with a job title", async () => {
  const input = "INFO submitted by Corina Runner";
  expect(await scrubbed(input, "person", "Corina Runner")).not.toContain("Runner");
});

it("retains sentence punctuation after a model-tagged employer", async () => {
  const input = "Ewa Kurek pracuje w Sosna Group. Done.";
  const output = await scrubbed(input, "org", "Sosna Group.");
  expect(output).toMatch(/ pracuje w .+\. Done\.$/);
  expect(output).not.toContain("Sosna");
  expect(output).not.toContain("Kurek");
});

it("keeps generic LDAP containers and service labels separate from directory identities", async () => {
  const row = 'dn: cn=Iona Branch,ou="Staff",ou=Meadow Labs,o=Olive Works,dc=test';
  const output = await scrubbed(row, "org", "Staff", "Meadow Labs");
  expect(output).toMatch(/^dn: cn=.+,ou="Staff",ou=.+,o=.+,dc=test$/);
  expect(output).not.toMatch(/Iona|Branch|Meadow|Olive/);
  const repeated = "dn: ou=Staff,o=Staff,dc=test";
  expect(await scrubbed(repeated, "org", "Staff")).not.toContain("Staff");
  const service = "dn: cn=Build Agent,ou=Service Accounts,dc=test";
  expect(await scrubbed(service, "person", "Build", "Accounts")).toBe(service);
  const company = "dn: cn=Jules Runner,ou=Staff GmbH,dc=test";
  expect(await scrubbed(company, "org", "Staff GmbH")).not.toMatch(/Jules|Runner|Staff/);
});

it("rejects a partial service guess without hiding adjacent people or companies", async () => {
  const row = 'reviewer="Archive  Worker" approver="June Hunter"';
  const output = await scrubbed(row, "person", "Worker", "June Hunter");
  expect(output).toContain('reviewer="Archive  Worker"');
  expect(output).not.toContain("June");
  const assignment = "processed by Archive Worker GmbH";
  expect(await scrubbed(assignment, "org", "Archive Worker GmbH")).not.toContain("Archive");
});

describe("diagnostic messages", () => {
  it("only treats a complete service account marker as fixed syntax", () => {
    expect(diagnosticRanges("Running as SYSTEM LLC")).toEqual([]);
  });

  it.each([
    ["listen tcp :8000: bind: address already in use", "address"],
    ["Error during WebSocket handshake: 404", "WebSocket"],
    ["WebSocket connection to 'wss://app.test/ws' failed", "WebSocket"],
    ["HTTP/2 403 Forbidden", "HTTP/2 403"],
    ["ERROR 1213: Deadlock found when trying to get lock", "Deadlock"],
    ["[INFO] BUILD FAILURE", "BUILD FAILURE"],
    ["PLAY RECAP ********", "PLAY RECAP"],
    ["Normal  Scheduled  2m  default-scheduler", "Scheduled"],
    ["Performing Queue::DispatchJob (Job ID: 3341)", "Performing Queue::DispatchJob"],
    [JSON.stringify({ log: "Started\nRunning as SYSTEM\nFinished: SUCCESS" }), "SYSTEM", "SUCCESS"],
    [JSON.stringify({ log: "On branch main\nChanges to be committed:" }), "Changes"],
    [JSON.stringify({ span: JSON.stringify({ name: "HTTP PUT", kind: "CLIENT" }) }), "HTTP PUT"],
  ])("preserves program output in %s", async (input, ...values) => {
    expect(await scrubbed(input, "org", ...values)).toBe(input);
  });

  it.each([
    ["Enqueued ReportJob (Job ID: 35) with arguments: Ana Lara", "Enqueued ReportJob", "Ana Lara"],
    ["[INFO] BUILD SUCCESS | Józef Bąk", "BUILD SUCCESS", "Józef Bąk"],
    ["Error during WebSocket handshake: Mia Bell", "WebSocket", "Mia Bell"],
    ["Finished: SUCCESS\nRobin Job", "SUCCESS", "Robin Job"],
  ])("leaves adjacent identities detectable in %s", async (input, label, name) => {
    const output = await scrubbed(input, "person", label, name);
    expect(output).toContain(label);
    for (const word of name.split(" ")) expect(output).not.toContain(word);
  });

  it.each([
    "Build Success GmbH",
    "WebSocket Partners",
    "Consumer Industries",
    "Connection Refused Ltd",
    "Finished: SUCCESS GROUP",
    "Dart Sass",
    "HTTP GET Solutions",
  ])("does not treat free text as a diagnostic in %s", async (input) => {
    expect(await scrubbed(input, "org", input)).not.toBe(input);
  });
});

describe("build tools and package names", () => {
  it.each([
    ["   Checking json-core v1.2.3-beta.1", "json-core", "v1.2.3"],
    ["> Task :web:compileKotlin UP-TO-DATE", "Kotlin UP-TO-DATE"],
    ["Execution failed for task ':core:compileJava'.", "failed", "compileJava"],
    ["Warning: deprecated in Dart Sass 3.1.4.", "Dart Sass"],
    ["Consumer group tasks-consumer rebalancing, generation 2", "Consumer"],
    ["Could not find variable in host_vars or group_vars", "host_vars"],
    ["On branch trunk\nChanges to be committed:", "On branch trunk", "Changes"],
  ])("keeps fixed syntax in %s", async (input, ...values) => {
    expect(await scrubbed(input, "org", ...values)).toBe(input);
  });

  it("only exempts a matching crate basename under a source directory", async () => {
    const input = "Compiling parser v0.2.0 (/Users/Elena/src/parser)";
    const ranges = diagnosticRanges(input);
    expect(ranges.map(({ start, end }) => input.slice(start, end))).toEqual([
      "Compiling parser v0.2.0",
      "parser",
    ]);
    const output = await scrubbed(input, "person", "Elena");
    expect(output).toContain("/Users/");
    expect(output).not.toContain("Elena");
    expect(output).toContain("/src/parser)");
    for (const path of ["/home/parser", "/Users/parser", "/src/alice"]) {
      const log = "Checking parser v0.2.0 (" + path + ")";
      expect(diagnosticRanges(log)).toEqual([{ start: 0, end: "Checking parser v0.2.0".length }]);
    }
  });

  it("leaves a company in a consumer group and a person beside a task detectable", async () => {
    const group = "Consumer group Falcon Labs rebalancing";
    expect(await scrubbed(group, "org", "Falcon Labs")).not.toContain("Falcon");
    const task = "> Task :build:compileKotlin FAILED | John Moss";
    const output = await scrubbed(task, "person", "compileKotlin FAILED | John Moss");
    expect(output).toContain("compileKotlin FAILED | ");
    expect(output).not.toContain("John");
  });
});

describe("interface commands with ambiguous names", () => {
  it.each([
    ['action="Save  Template"', "Save"],
    ['caption="Open Table" retry=false', "Open Table"],
    ["?button=Preview+Sheet&ok=true", "Preview"],
    [JSON.stringify({ log: 'caption="Create  List" count=4' }), "List"],
    ['{"menu":"Print Document","active":true}', "Document"],
  ])("recognizes complete captions in %s", async (input, text) => {
    expect(await scrubbed(input, "org", text)).toBe(input);
  });

  it.each([
    ["customer: Open Table", "Open Table"],
    ["contact: Open Table", "Open Table"],
    ['log("New  Page")', "New  Page"],
    ['to="Create  List", retry=false', "Create  List"],
    ['action="Open Table GmbH"', "Open Table GmbH"],
    ['button="New  Page Works"', "New  Page Works"],
  ])("preserves evidence for a company in %s", async (input, text) => {
    const output = await scrubbed(input, "org", text);
    expect(output).not.toContain(text.split(" ")[0]);
  });
});

describe("localized diagnostic messages", () => {
  it.each([
    ["+ Wymagane potwierdzenie", "Wymagane"],
    ["Error: Zugriff verweigert", "Zugriff"],
    ['{"message":"Verificación necesaria"}', "Verificación"],
    ['showWarning("Connexion refusée")', "refusée"],
    ["[jobs] WARN Permesso negato", "Permesso"],
    ["result=Authentication failed", "Authentication"],
    ["FAIL tests/panel.test.tsx > renders Session expired", "FAIL", "Session"],
  ])("ignores a partial model guess inside a complete message in %s", async (input, ...parts) => {
    expect(await scrubbed(input, "org", ...parts)).toBe(input);
  });

  it("uses the source width for a decomposed status next to a person", async () => {
    const status = "Prüfung erforderlich".normalize("NFD");
    const input = "status: " + status + " | Nina Bell";
    const output = await scrubbed(input, "person", status + " | Nina Bell");
    expect(output).toContain(status + " | ");
    expect(output).not.toContain("Nina");
    expect(output).not.toContain("Bell");
  });

  it.each([
    ["+ Wymagana kontrola sp. z o.o.", "Wymagana kontrola"],
    ['{"status":"Zugriff verweigert GmbH"}', "Zugriff verweigert"],
    ["notice: Access Pending Partners", "Access Pending"],
    ["customer: Approval Required", "Approval Required"],
    ["service-owner: Connexion refusée", "Connexion refusée"],
    ["message: Verification Required.Consulting", "Verification Required"],
    ["FAIL Mira Long", "Mira Long"],
  ])("keeps a longer name or unrelated field in %s detectable", async (input, name) => {
    expect(await scrubbed(input, "org", name)).not.toContain(name);
  });
});

describe("ticket and conversation syntax", () => {
  it.each([
    ["Ticket #104 reassigned to Ada Moore", "Ticket #104", "Ada Moore"],
    ["Task 83 processed by Sara Lee", "Task 83", "Sara Lee"],
    ["> Please verify Oleg Stern before sending.", "Please", "Oleg Stern"],
    ["Support: Could you contact Marta Rose?", "Could you", "Marta Rose"],
    ["Agent: checking\r\nfull_name=Joe West", "checking", "Joe West"],
    ["Support: please wait.\nfull_name=Joe West", "please wait", "Joe West"],
    ["[18:21] Ola Kent: Checking.", "Checking", "Ola Kent"],
    ["[09:51:01] Hana Lee: Got it!", "09:51:01", "Hana Lee"],
  ])("separates fixed text from the person in %s", async (input, label, name) => {
    const output = await scrubbed(input, "person", label, name);
    expect(output).toContain(label);
    for (const word of name.split(" ")) expect(output).not.toContain(word);
  });

  it("keeps a timestamped speaker when a model includes the reply", async () => {
    const input = "[15:34] Sofia Park: Yes, thanks.";
    const output = await scrubbed(input, "person", input);
    expect(output).toContain("[15:34]");
    expect(output).toContain("Yes, thanks.");
    expect(output).not.toContain("Sofia");
    expect(output).not.toContain("Park");
  });

  it.each([
    ["Contact: Please Check Ltd", "Please Check Ltd"],
    ["[11:45] Admin: John Done", "John Done"],
    ["[14:02] Checking Mills: hello", "Checking Mills"],
    ["customer: Checking", "Checking"],
    ["Please Sawyer filed a request", "Please Sawyer"],
    ["Support: Thank You LLC", "Thank You LLC"],
    ["Case 123456789 assigned to Mila Jones", "Case 123456789"],
  ])("does not suppress ambiguous matches in %s", async (input, text) => {
    expect(await scrubbed(input, "org", text)).not.toContain(text);
  });
});

describe("automated participants", () => {
  it.each([
    "[10:32] Archive Worker: retrying",
    "> Archive Worker wrote:\n> received",
    "Task 88 assigned to Archive Worker (View File).",
    "Subject: received\r\nFrom: Archive Worker",
    JSON.stringify({ line: 'reviewer="Archive Worker" retry=true' }),
    JSON.stringify({ event: JSON.stringify({ actor: "Archive Worker" }) }),
  ])("keeps a complete process label in %s", async (input) => {
    const output = await scrubbed(input, "org", "Archive Worker");
    expect(output).toContain("Archive Worker");
  });

  it.each([
    "From: Archive Worker",
    "Subject: queued\nFrom: Archive Worker <archiver@site.test>",
    "Task 18 assigned to Archive Worker (GmbH)",
    "Task 18 assigned to Archive Worker Ltd.",
    "Task 18 assigned to Archive Worker (Mina Lee)",
    'patient="Archive Worker"',
    'employee="Archive Worker"',
    JSON.stringify({ line: 'full_name="Archive Worker"' }),
    '[09:19] Archive Worker: retry\ncompany="Archive Worker Ltd"',
    '[09:19] Archive Worker: retry\npatient="archive  worker"',
    '[09:19] Archive Worker: retry\nemail="archive.worker@example.test"',
  ])("keeps identity evidence in %s", async (input) => {
    expect(await scrubbed(input, "person", "Archive Worker")).not.toContain("Archive Worker");
  });

  it("does not suppress a speaker with a job title for a surname", async () => {
    const input = "[09:49] Ellie Hunter: checking\n[09:51] Job Worker: thanks";
    const output = await scrubbed(input, "person", "Ellie Hunter", "Job Worker");
    expect(output).not.toContain("Ellie");
    expect(output).not.toContain("Job Worker");
  });
});

describe("quoted schema keys inside an encoded payload", () => {
  it("keeps a key and enum but still changes their neighboring value", async () => {
    const input = JSON.stringify({
      event: JSON.stringify({ actor: "Nina Mills", kind: "SERVER" }),
    });
    const output = await scrubbed(input, "person", "actor", "SERVER");
    const inner = JSON.parse(JSON.parse(output).event);
    expect(inner.kind).toBe("SERVER");
    expect(inner.actor).toBeDefined();
    expect(inner.actor).not.toContain("Nina");
  });

  it.each([1, 2, 3])("trims a key and its escaped separator at depth %i", async (depth) => {
    let input = JSON.stringify({ item: "Nina Mills" });
    for (let i = 0; i < depth; i++) input = JSON.stringify({ data: input });
    const guess = input.slice(input.indexOf("item"), input.indexOf("Mills") + 5);
    let output = await scrubbed(input, "person", guess);
    for (let i = 0; i < depth; i++) output = JSON.parse(output).data;
    const value = JSON.parse(output).item;
    expect(value).toBeDefined();
    expect(value).not.toContain("Nina");
    expect(value).not.toContain("Mills");
  });

  it("retains a model match on an unknown dictionary key", async () => {
    const input = JSON.stringify({ data: JSON.stringify({ Darren: 9 }) });
    const output = await scrubbed(input, "person", "Darren");
    expect(output).not.toContain("Darren");
    expect(Object.values(JSON.parse(JSON.parse(output).data))).toEqual([9]);
  });
});

describe("units and legal forms", () => {
  it.each([
    ["output: 9.5 MiB", "MiB"],
    ["Total: 7 KG", "7 KG"],
    ['{"weight_unit":"kg"}', "kg"],
    ["Rechtsform: GmbH", "GmbH"],
    ['legal_form="Sp. z o.o."', "Sp. z o.o."],
    ["Entity type: LLC", "LLC"],
    ["SELECT COUNT(1) FROM logs", "SELECT COUNT"],
  ])("keeps a complete unit or type in %s", async (input, text) => {
    expect(await scrubbed(input, "org", text)).toBe(input);
  });

  it.each([
    ['vendor="Nova 42 KG"', "Nova 42 KG"],
    ["Subject: Wave 48 KB", "Wave 48 KB"],
    ["Type: Velora GmbH", "Velora GmbH"],
    ['entity_type="Glade LLC"', "Glade LLC"],
    ["suffix: Orange Inc.", "Orange Inc."],
  ])("does not mistake part of a business name for a unit in %s", async (input, text) => {
    const output = await scrub(input, { config, semantic: tagging("org", text) });
    const start = input.indexOf(text);
    expect(
      output.replacements.some(
        (span) => span.sourceStart === start && span.sourceEnd === start + text.length,
      ),
    ).toBe(true);
  });

  it("preserves the form and masks a nearby company", async () => {
    const input = "Legal form: GmbH | customer: Velora Partners";
    const output = await scrubbed(input, "org", "GmbH", "Velora Partners");
    expect(output).toContain("Legal form: GmbH | customer: ");
    expect(output).not.toContain("Velora");
  });
});

it("keeps the message prefix when an organization prediction includes it", async () => {
  for (const prefix of ["+ ", "[09:12] Bot: ", "RuntimeError: "]) {
    const input = prefix + "Coastal Peak GmbH";
    const output = await scrubbed(input, "org", input);
    expect(output.startsWith(prefix)).toBe(true);
    expect(output).not.toContain("Coastal Peak");
  }
});

it("separates qualified method names from semantic predictions in arguments", async () => {
  const input = 'Mail::Dispatch.run(description: "Olga Winter")';
  const output = await scrubbed(input, "person", "Dispatch", "Olga Winter");
  expect(output).toMatch(/^Mail::Dispatch\.run\(description: "[^"]+"\)$/);
  expect(output).not.toContain("Winter");
});

it("recognizes compact JVM frames inside a serialized trace without hiding arguments", async () => {
  const message = "error\n at app.Queue.add(Queue.java:21)\n at app.Queue.run(Mina Fox)";
  const input = JSON.stringify({ message });
  const result = await scrubbed(input, "person", "Queue", "Queue.java", "Mina Fox");
  const parsed = JSON.parse(result);
  expect(parsed.message).toContain("at app.Queue.add(Queue.java:21)");
  expect(parsed.message).not.toContain("Mina Fox");
});

it("keeps build and authentication output separate from adjacent account information", async () => {
  const cases = [
    ["Started by timer", "timer"],
    ["Step 2/6 : RUN npm install", "RUN npm"],
    ["Permission denied (publickey,password)", "Permission"],
    ["Job upload failed with exit code 1", "Job"],
  ] as const;
  for (const [prefix, noise] of cases) {
    const input = prefix + '\nowner="Maya Kim"';
    const result = await scrubbed(input, "person", noise, "Maya Kim");
    expect(result).toContain(prefix);
    expect(result).not.toContain("Maya Kim");
  }
  expect(await scrubbed("Job Leo failed", "person", "Job Leo")).not.toContain("Job Leo");
});

describe("status words in business fields", () => {
  it.each([
    "<vendor>Access Denied</vendor>",
    "<customer>Access Denied</customer>",
    "ref;vendor;id\n1;Access Denied;4",
    "ref;status;customer\n2;ready;Access Denied",
    "ref;customer;id\n1;other;5\n2;Access Denied;6",
  ])("retains a company prediction in %s", async (input) => {
    expect(await scrubbed(input, "org", "Access Denied")).not.toContain("Access Denied");
  });

  it.each([
    '<span class="warning">Access Denied</span>',
    '<button aria-label="Access Denied">OK</button>',
    "ref;status;id\n1;waiting;2\n3;Access Denied;4",
  ])("preserves the diagnostic in %s", async (input) => {
    expect(await scrubbed(input, "org", "Access Denied")).toBe(input);
  });
});

it("retains the markup when a prediction covers both element and trading name", async () => {
  const input = "<vendor>Access Denied</vendor>";
  const output = await scrubbed(input, "org", input);
  expect(output).toMatch(/^<vendor>[^<>]+<\/vendor>$/);
  expect(output).not.toContain("Access Denied");
});

it("keeps SQL syntax in technical examples even when the key looks like a party", async () => {
  const input = 'vendor="SELECT COALESCE"';
  expect(await scrubbed(input, "org", "SELECT COALESCE")).toBe(input);
});

describe("interface phrases and party fields", () => {
  it.each([
    ['button_label="Open Projects"', "Projects"],
    ["<menuitem>Recent Files</menuitem>", "Recent Files"],
    ['category="Edit  Profile"', "Edit"],
    ['action="Save As"', "Save As"],
    ["<caption>Advanced Search</caption>", "Advanced Search"],
    ['id,action,owner\n1,"Open  Tables",null', "Tables"],
  ])("recognizes complete controls in %s", async (input, value) => {
    expect(await scrubbed(input, "org", value)).toBe(input);
  });

  it.each([
    ["vendor: Read Only\ncode: 200", "Read Only"],
    ["customer: User Group | ref=3", "User Group"],
    ['customer="Open Projects"', "Open Projects"],
    ['supplier="Advanced Search"', "Advanced Search"],
    ["<owner>Edit  Page</owner>", "Edit  Page"],
    ['category="Harbour Works"', "Harbour Works"],
    ['button_label="Recent Files Inc."', "Recent Files Inc."],
  ])("does not suppress the corresponding name in %s", async (input, value) => {
    expect(await scrubbed(input, "org", value)).not.toContain(value);
  });
});

describe("partial predictions in service sender positions", () => {
  it.each([
    ["> Service Runner wrote:\n> Please retry", "Runner"],
    ["Subject: test\nFrom: Network Listener\n", "Network"],
    ["INFO recorded by Pipeline Worker | count=3", "Worker"],
    ["Ticket routed to Archive Watcher (reports) for approval", "Archive Watcher"],
  ])("recognizes the complete operational role in %s", async (input, value) => {
    expect(await scrubbed(input, "person", value)).toBe(input);
  });

  it.each([
    ["> Nina Runner wrote:\n> Please retry", "Runner"],
    ['company="Service Runner"', "Runner"],
    ["From: Network Listener GmbH\nSubject: test", "Network"],
    ['> Email Runner wrote:\n> ask her\nfull_name="Mina Runner"', "Runner"],
    ["Ticket routed to Archive Watcher Ltd. (reports) for approval", "Archive Watcher"],
  ])("preserves independent evidence for a name in %s", async (input, value) => {
    expect(await scrubbed(input, "person", value)).not.toContain(value);
  });
});

it("recognizes a numbered exception only where followed by a stack frame", async () => {
  const header = "DeliveryError #33721";
  const input = header + '\r\n at org.store("Mira Aster")';
  const output = await scrubbed(input, "org", header, "Mira Aster");
  expect(output.startsWith(header + "\r\n at org.store(")).toBe(true);
  expect(output).not.toContain("Mira Aster");
  expect(diagnosticRanges(header)).toEqual([]);
});

it("keeps numbers and separators outside a company cell when the prediction crosses columns", async () => {
  for (const delimiter of [";", "|", "\t"]) {
    const header = ["quantity", "description", "total"].join(delimiter);
    const row = ["21", "North Shore GmbH", "48"].join(delimiter);
    const output = await scrubbed(header + "\n" + row, "org", row);
    const parts = output.split("\n")[1]!.split(delimiter);
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe("21");
    expect(parts[1]).not.toContain("North Shore");
    expect(parts[2]).toBe("48");
  }
});

it("retains a neighboring identity inside a weak company prediction", async () => {
  for (const other of ["Mara Lake", "李", "90210", "N."]) {
    const text = "River Works LLC;" + other;
    const row = "record;description;detail\n8;" + text;
    const semantic = async (input: string) =>
      (await tagging("org", text)(input)).map((span) => ({ ...span, score: 0.43 }));
    const output = (await scrub(row, { config, semantic })).output;
    expect(output).not.toContain("River Works");
    expect(output).not.toContain(other);
  }
});

it("still finds the next table after a block of measured values", async () => {
  const input = "id;description;total\n5;Deal Ltd;12\nid;username;age\n3;rose;56";
  const result = await scrub(input, { config });
  expect(result.output).not.toContain("Deal Ltd");
  expect(result.output).not.toContain("rose");
  expect(result.output).toContain(";12\nid;username;age\n3;");
});

describe("surnames shared with a process", () => {
  it.each([
    'reviewer="Archive  Runner"',
    "assignee: archive runner",
    "[11:00] Archive Runner: hello",
    "Request approved by Archive Runner",
    "Subject: logs\nFrom: Archive Runner",
    "id,owner,ok\n31,Archive Runner,true",
  ])("keeps the process intact in %s", async (entry) => {
    const input = 'full_name="Alma Runner"\n' + entry;
    const { output } = await scrub(input, { config });
    expect(output).not.toContain("Alma Runner");
    expect(output.endsWith(entry)).toBe(true);
  });

  it.each([
    'actor="Molly Runner"',
    "[11:00] Runner: hello",
    'actor="archive runner"\ncompany="Archive Runner Ltd"',
    '[11:00] Archive Runner: hello\nfull_name="Archive Runner"',
  ])("keeps independent evidence in %s", async (entry) => {
    const input = 'full_name="Alma Runner"\n' + entry;
    expect((await scrub(input, { config })).output).not.toMatch(/runner/i);
  });
});

describe("partial predictions on diagnostics and counters", () => {
  it.each([
    ["Grace Period: pending (attempt 42)", "Grace Period"],
    ["Batch Size: failed (attempt 2)", "Batch Size"],
    ["[102] Node Upgrade: running\nHealth Check: OK", "de"],
    ["Merge pull request #714 from fix/schema", "ge"],
    ["  - name: Install\r\n    run: npm ci", "Install"],
    ["Vary: Origin, Accept-Encoding\nStrict-Transport-Security: max-age=10", "Origin", "Stric"],
    ["UPDATE tasks SET state='OK' WHERE seq=89761;", "=897"],
    ["SELECT state FROM jobs WHERE revision >= 729", ">= 72"],
    ["TRACE\r\nreceived", "TRA"],
  ])("preserves syntax in %s", async (input, ...values) => {
    expect(await scrubbed(input, "person", ...values)).toBe(input);
  });

  it.each([
    ["Grace Palmer: pending (attempt 2)", "Grace Palmer"],
    ["Max Stern: failed (attempt 3)", "Max Stern"],
    ["Grace Period: I am available", "Grace Period"],
    ["[410] Nora Drain: pending", "Nora Drain"],
    ["- name: Hanna Park\n  run: npm ci", "Hanna Park"],
    ["SELECT id FROM tasks WHERE seq=5 AND reviewer='Susan Doe'", "Susan Doe"],
    ["Vary: Origin\nX-Owner: Lara Finch", "Lara Finch"],
  ])("retains the person in %s", async (input, value) => {
    expect(await scrubbed(input, "person", value)).not.toContain(value);
  });
});

describe("service and command pairs", () => {
  it.each([
    '{"object":"Open Table",\n  "index":58,\n  "actor":"Mail Processor"}',
    'summary,seq,author\n"Open Table",3,"Mail Processor"',
    'reviewer="Mail Processor" retry=2 note="Open Table"',
    '{"actor":"Mail Processor","object":"Open Table"}',
    'assignee="Mail Processor" title="Open Table" ref=21',
    'event.dispatch(["Mail Processor", "Open Table", 75])',
    'at service.notify("Open Table", "Mail Processor")',
    '- value: "Open Table"\r\n+ value: "Mail Processor"',
    '{"before":"Open Table","after":"Mail Processor"}',
    'id,owner,summary\n5,"Mail Processor","Open Table"',
    "Request routed to Mail Processor (Open Table) for review.",
  ])("keeps complete paired values and partial model matches in %s", async (input) => {
    expect(await scrubbed(input, "org", "Mail Processor", "Open Table")).toBe(input);
    expect(await scrubbed(input, "person", "Mail", "Table")).toBe(input);
  });

  it("uses the service vocabulary only with an adjacent command", async () => {
    const input = 'dispatch(["Job Worker", "Open  Table", 73])';
    expect(await scrubbed(input, "org", "Job Worker", "Open  Table")).toBe(input);
    const client = 'dispatch(["Job Worker", "Stone Woodland", 73])';
    expect(await scrubbed(client, "org", "Job Worker", "Stone Woodland")).not.toContain(
      "Job Worker",
    );
    const person = 'dispatch(["Nina Kay", "Open Table", 73])';
    expect(await scrubbed(person, "org", "Nina Kay", "Open Table")).not.toContain("Nina Kay");
  });

  it("retains a declared business across case and spacing changes", async () => {
    const input = 'emit("Job Watcher", "Open  Table")\ncompany="open table Ltd"';
    const result = await scrubbed(input, "org", "Job Watcher", "Open  Table");
    expect(result).toContain("Job Watcher");
    expect(result.toLowerCase()).not.toContain("table");
  });

  it.each([
    'company="Mail Processor" vendor="Open Table"',
    'actor="Mail Processor" retry="Nina Kay" object="Open Table"',
    '{"actor":"Mail Processor"},{"object":"Open Table"}',
    'summary,ref,author\n"Open Table",3,"Mail Processor"',
    'actor="Mail Processor" company="Raven LLC" object="Open Table"',
    'actor="Mail Processor"\nobject="Open Table"',
    'id,company,customer\n5,"Mail Processor","Open Table"',
    'owner="Mail Processor" object="Open Table LLC"',
    'register("Mail Processor", "Open Table")',
  ])("does not suppress the company in %s", async (input) => {
    expect(await scrubbed(input, "org", "Open Table")).not.toContain("Open Table");
  });

  it("keeps the parentheses around company names, including a model span crossing the bracket", async () => {
    const input = "Ticket assigned to Nina Kay (Open Table LLC).";
    expect(await scrubbed(input, "org", "Open Table LLC)")).toMatch(
      /^Ticket assigned to (?!Nina Kay)[^()]+ \([^()]+\)\.$/,
    );
    const result = await scrub(input, { config });
    expect(
      result.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd)),
    ).toEqual(["Nina Kay", "Open Table LLC"]);
  });

  it("distinguishes commercial parties from technical controls without a model", async () => {
    const input = 'button="Upload File" supplier="Download File" vendor="Connection reset"';
    const result = await scrub(input, { config });
    expect(result.output).toMatch(
      /^button="Upload File" supplier="(?!Download File)[^"]+" vendor="Connection reset"$/,
    );
  });

  it("keeps repeat protection when a trading name also appears on a button", async () => {
    const input = 'button="Download File" supplier="Download File"';
    const result = await scrub(input, { config });
    expect(result.replacements).toHaveLength(2);
    expect(result.output).not.toContain("Download File");
  });
});
