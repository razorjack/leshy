import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd));
};

it("uses the record type to distinguish a display name from a UI property", async () => {
  const input =
    "🔎 User(id=84, display='élise  d’ávila')\nCard(display='Main Window')\nEmployee { display: \"山田 太郎\" }";
  expect(await matches(input)).toEqual(["élise  d’ávila", "山田 太郎"]);
});

it("limits display hints to the typed object and respects disabled person detection", async () => {
  const value = "dara  xu";
  const input = "Person(display='" + value + "')";
  expect(
    await matches("AccountPerson(display='" + value + "')\nUser(display='inline-block')"),
  ).toEqual([]);
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((detector) => detector.type !== "person");
  expect((await scrub(input, { config: disabled })).output).toBe(input);
});

it("redacts repeated names in mail link attributes and content at their own offsets", async () => {
  const name = "đức  ngô";
  const row =
    '<a aria-label=" ' +
    name +
    '" href="mailto:notify@demo.test" title="' +
    name +
    '"> ' +
    name +
    " </a>";
  const result = await scrub(row, { config });
  expect(await matches(row)).toEqual([name, "notify@demo.test", name, name]);
  expect(result.output).not.toContain(name);
  expect(result.output).toMatch(/"> [^<]+ <\/a>$/);
});

it("keeps ordinary actions and unrelated links even when their labels repeat", async () => {
  for (const label of ["Send email", "Customer Support", "Kontakt aufnehmen", "Sales Team"]) {
    const row = '<a title="' + label + '" href="mailto:notify@demo.test">' + label + "</a>";
    expect(await matches(row)).toEqual(["notify@demo.test"]);
  }
  expect(await matches('<a href="/news" title="Recent updates">Recent updates</a>')).toEqual([]);
});

it("recognizes full names introducing a chat message despite irregular case and spacing", async () => {
  const chat = "🔧 elisabeth   weber: Ready?\r\n[15:28] bảo ngô: OK.\r\n15:29 Support: Thanks.";
  expect(await matches(chat)).toEqual(["elisabeth   weber", "bảo ngô"]);
  expect(await matches('{"body":"ELISABETH WEBER: Are we done?"}')).toEqual(["ELISABETH WEBER"]);
});
it("keeps multiword headings and support labels out of the conversation", async () => {
  const log =
    "09:30 Connection Error: Retry!\n09:31 Support: Reconnecting\nElisabeth Weber: active\n[11:11] Customer Support: All clear!";
  expect(await matches(log)).toEqual([]);
});

it("recognizes lower-case role values in quoted fields and table cells", async () => {
  const record = JSON.stringify({ contact: "thanh  phan", reviewer: "elisabeth   ziegler" });
  expect(await matches(record)).toEqual(["thanh  phan", "elisabeth   ziegler"]);
  const table = "row\tcontact\tstate\n78\trūta  žukauskaitė\tok";
  expect(await matches(table)).toEqual(["rūta  žukauskaitė"]);
});
it("keeps departmental mail labels, technical roles and unrelated values", async () => {
  const input = JSON.stringify({
    contact: "service desk",
    owner: "release branch",
    client: "mobile application",
    sender: "support team",
  });
  expect(await matches(input)).toEqual([]);
});

it("distinguishes unassigned roles from the same words under an explicit name key", async () => {
  for (const value of [
    "not  assigned",
    "not provided",
    "all users",
    "on call",
    "no one",
    "Automatic Reply",
  ]) {
    const row = JSON.stringify({ contact: value });
    expect(await matches(row)).toEqual([]);
  }
  expect(await matches('{"full_name":"No One"}')).toEqual(["No One"]);
});

it("distinguishes successive role binds from a two-column table", async () => {
  const input = JSON.stringify({
    prefix: "🌐",
    entries: [
      ["buyer", "alice  klein"],
      ["seller", "Luis García"],
      ["fullName", "li  wei"],
    ],
  });
  expect(await matches(input)).toEqual(["alice  klein", "Luis García", "li  wei"]);
  const { output } = await scrub(input, { config });
  expect(JSON.parse(output).entries.map(([key]: string[]) => key)).toEqual([
    "buyer",
    "seller",
    "fullName",
  ]);
});

it("leaves role placeholders alone and still reads a table headed by a role", async () => {
  expect(await matches('[["buyer","not assigned"],["seller","on call"]]')).toEqual([]);
  expect(await matches('[["buyer","status"],["Leo Scott","closed"],["Eva Reed","open"]]')).toEqual([
    "Leo Scott",
    "Eva Reed",
  ]);
});

it("also accepts person names under a direct buyer or seller key", async () => {
  const input = '{"buyer":"Asha Roy","seller":"anna west","seller_status":"active"}';
  expect(await matches(input)).toEqual(["Asha Roy", "anna west"]);
});

it("still reads the name column when the first row starts with a role", async () => {
  const input = '[["name","status"],["Doctor","active"],["Anna","active"]]';
  expect(await matches(input)).toContain("Anna");
});

it("protects a quoted mailbox display and a Markdown link label at their original offsets", async () => {
  const input =
    '🚲 relay: " nguyễn  an " <a@example.test> or [alice  o’neil](mailto:alice@example.test?subject=info)';
  expect(await matches(input)).toEqual([
    "nguyễn  an",
    "a@example.test",
    "alice  o’neil",
    "alice@example.test",
  ]);
  const { output } = await scrub(input, { config });
  expect(output).toMatch(/relay: " [^"]+ " <[^>]+> or \[[^\]]+\]\(mailto:[^?]+\?subject=info\)/);
});

it("keeps generic actions and unrelated link labels", async () => {
  for (const label of [
    "Send feedback",
    "Reply now",
    "Service Desk",
    "Technical Support",
    "View profile",
  ]) {
    expect(await matches("[" + label + "](mailto:a@example.test)")).toEqual(["a@example.test"]);
    expect(await matches('"' + label + '" <a@example.test>')).toEqual(["a@example.test"]);
  }
  expect(await matches("[Anna Rivera](https://demo.test)")).toEqual([]);
});

it("keeps a standalone Kontakt prompt and covers the personal label that follows", async () => {
  for (const name of ["Klara Łęcka", "jörg  de witt", "MARÍA O’NEIL"]) {
    expect(await matches("Kontakt " + name + " <a@example.test>")).toEqual([
      name,
      "a@example.test",
    ]);
  }
  expect(await matches("Kontaktova Müller <a@example.test>")).toEqual([
    "Kontaktova Müller",
    "a@example.test",
  ]);
});

it("recognizes multilingual speakers beside an IRC reply and preserves the message", async () => {
  const text = "Noe\u0308lle  de Sá";
  const input =
    "[21:24] <" + text + "> hello\r\n<client> hi!\r\n<" + text + "> 📥\r\n<maeve klein> ok";
  const { output } = await scrub(input, { config });
  expect(await matches(input)).toEqual([text, text, "maeve klein"]);
  expect(output).toMatch(/^\[21:24\] <([^>]+)> hello\r\n<client> hi!\r\n<\1> 📥\r\n<[^>]+> ok$/);
});
it("requires a neighboring distinct turn and keeps markup attributes", async () => {
  for (const input of [
    "<parser stage> start\n\n<output buffer> ready",
    "<dialog open> Closed</dialog>\n<select multiple> Choices</select>",
    "<CustomBox hidden> closed\n<TitleBar disabled> locked",
    "<Access Request> failed\n<Service Desk> retry",
    "<Update Build> pending\n<Update Build> done",
  ])
    expect(await matches(input)).toEqual([]);
});

it("recognizes complete unquoted names before testing the role", async () => {
  for (const [input, name] of [
    ["assignee: anna  castaño\r\nstatus: open", "anna  castaño"],
    ["X-Actor: elisabeth meier\r\nX-Count: 2", "elisabeth meier"],
    ["enduser.display_name=tae ho kim peer.service=trace", "tae ho kim"],
    ["?recipient=alice klein&lang=en", "alice klein"],
    ["contact: hà trương | pending", "hà trương"],
    ["actor=Rafael Ibarra duration=5ms", "Rafael Ibarra"],
  ] as const)
    expect(await matches(input)).toEqual([name]);
});

it("preserves adjacent tokens and nonpersonal role values", async () => {
  for (const row of [
    "assignee=not assigned",
    "contact: support team",
    "X-Actor: Build Agent",
    "recipient: all users",
    "contact: anna will call in five minutes",

    "reviewer: Grace Period",
  ]) {
    expect(await matches(row)).toEqual([]);
  }
});

it("retains the original login detector when no complete person field is accepted", async () => {
  for (const input of ["actor=worker-17 queue=orders", "reviewer: build-user pending"]) {
    const { replacements } = await scrub(input, { config });
    expect(replacements.map((r) => r.type)).toEqual(["username"]);
  }
});

it("recognizes unfamiliar assignees and actors without consuming operational phrases", async () => {
  for (const name of ["min-jae kwon", "søren ngô", "निशा वर्मा"]) {
    expect(await matches("assignee: " + name)).toEqual([name]);
    expect(await matches("X-Actor: " + name)).toEqual([name]);
  }
  for (const row of [
    "X-Actor: Build Server",
    "actor=Local Process",
    "contact: Email us today",
    "contact: please click here",
    "contact: build pipeline",
    "reviewer: Release Branch",
  ]) {
    expect(await matches(row)).toEqual([]);
  }
});

it("does not exclude actual surnames that are also technical terms", async () => {
  for (const name of ["Iona Branch", "Jules Runner", "ravi nanda", "manu cai"]) {
    expect(await matches('assignee="' + name + '"')).toEqual([name]);
  }
});

it("recognizes directory names without splitting company punctuation", async () => {
  for (const name of ["maia  nieminen", "Gómez\\, León", "王 小明"]) {
    const row =
      "dn: cn=" + name + ",o=Jasper, Silva & Co.,ou=People,dc=example,dc=test\r\nstatus: ok";
    expect(await matches(row)).toEqual([name, "Jasper, Silva & Co."]);
    const output = (await scrub(row, { config })).output;
    expect(output).toMatch(/^dn: cn=.+,o=.+,ou=People,dc=example,dc=test\r\nstatus: ok$/);
  }
});
it("keeps directory components and certificate hosts outside name spans", async () => {
  expect(await matches("DN: cn=build agent,ou=QA,dc=local")).toEqual([]);
  expect(await matches("dn: cn=build-host,ou=Tools,dc=local")).toEqual([]);
  expect(await matches("subject=CN=localhost,O=test")).toEqual([]);
  expect(await matches('dn: cn="mei chen"+o="Mica Labs",dc=test')).toEqual([
    "mei chen",
    "Mica Labs",
  ]);
});

it("treats quoted and escaped separators as data in directory attributes", async () => {
  for (const org of ['"Nero,dc=fiction"', "Rose\\,ou=Music", "Cove\\\\"]) {
    const row = 'dn: cn="",o=' + org + ",dc=local";
    expect(await matches(row)).toEqual([org.replaceAll('"', "")]);
  }
  expect(await matches('dn: o="",dc=local')).toEqual([]);
});

it("distinguishes operational roles from explicitly identified people and companies", async () => {
  for (const label of [
    "Product Owner",
    "Billing Team",
    "Server Failure",
    "Release Operator",
    "No Approver",
  ]) {
    expect(await matches('reviewer="' + label + '"')).toEqual([]);
    expect(await matches('full_name="' + label + '"')).toEqual([label]);
    expect(await matches('company="' + label + '"')).toEqual([label]);
  }
});

it("accepts reviewer and author names without requiring a first-name lookup", async () => {
  for (const name of ["arunima sati", "лилия север", "江口 柚子", "علي قاسم"]) {
    expect(await matches('reviewer="' + name + '"')).toEqual([name]);
    expect(await matches("id,author\n31," + name)).toEqual([name]);
  }
});

it("does not claim the first word of a system role as a login", async () => {
  for (const value of ["system administrator", "help desk", "background worker", "unassigned"]) {
    expect(await matches("assignee: " + value)).toEqual([]);
  }
  expect(await matches("assignee=build.ops owner=klein_42")).toEqual(["build.ops", "klein_42"]);
  expect(await matches("username=unassigned")).toEqual(["unassigned"]);
});

it("uses a reply to recognize an unfamiliar multi-word speaker", async () => {
  for (const name of ["Nōqira Diguil", "Will Frost", "سلمى بدر", "山田 花子", "mītu sinā"]) {
    expect(await matches(name + ": Retry?\r\n  Support: OK")).toEqual([name]);
  }
});

it("requires conversational evidence when a label precedes a role", async () => {
  for (const text of [
    "Service Unavailable: retry?\nUser: TBC",
    "Task Runner: enabled\nOperator: online",
    "Request Time: valid?\nAgent: ready",
    "Task Runner: retry?\nStatus: OK",
  ])
    expect((await scrub(text, { config })).output.split("\n")[0]).toBe(text.split("\n")[0]);
});

it("reads personal mail link labels without a given-name lookup", async () => {
  for (const name of ["hà trương".normalize("NFD"), "جنى طارق", "李 小梅", "SABINE VON AUE"]) {
    const row = "📨 [  " + name + " ](mailto:x@demo.test?subject=info)";
    expect(await matches(row)).toEqual([name, "x@demo.test"]);
  }
  for (const label of [
    "Get in touch",
    "Report an issue",
    "Talk to us",
    "Join our list",
    "Ask a question",
  ]) {
    expect(await matches("[" + label + "](mailto:x@demo.test)")).toEqual(["x@demo.test"]);
  }
});

it("captures a complete recipient while preserving handoff punctuation and context", async () => {
  for (const row of [
    'Delegated to "mei li".',
    "Reassigned to mei li [priority: low]",
    "Przypisano do mei li.",
    "Neu zugewiesen an: mei li",
    "Ticket was transferred to mei li!",
    "📥 Case escalated to mei li\r\nState: OK",
    "on-call: mei li",
    "on-call=mei li",
    "Assigned to mei li by automation.",
  ]) {
    expect(await matches(row)).toEqual(["mei li"]);
    const result = await scrub(row, { config });
    expect(result.output).toBe(row.replace("mei li", result.replacements[0]!.fake));
  }
  expect(await matches("Assigned to An Đặng.")).toEqual(["An Đặng"]);
  expect(await matches("Assigned to Can Öz.")).toEqual(["Can Öz"]);
  expect(await matches("Assigned to أشرف بدر.")).toEqual(["أشرف بدر"]);
  expect(await matches("Assigned to Li O’Shea.")).toEqual(["Li O’Shea"]);
});

it("leaves assignment targets that describe systems and schedules intact", async () => {
  for (const row of [
    "Assigned to the main queue.",
    "Reassigned to next sprint.",
    "Case transferred to Customer Support.",
    "Assigned to a different project",
    "on-call: Round Robin",
    "On Call: Need a copy?\nSupport: Yes",
    "Data transferred to Local Storage",
    "Job reassigned to background worker.",
    "Delegated to System Administrator.",
  ])
    expect(await matches(row)).toEqual([]);
});

it("distinguishes commercial parties from technical groups and annotates the right type", async () => {
  for (const company of ["Vela GmbH", "Baird, Cruz and Ko", "Frost - O’Dinn", "Anwar Group"]) {
    const row = JSON.stringify([
      ["buyer", "mai trần"],
      ["seller", company],
    ]);
    const result = await scrub(row, { config });
    expect(await matches(row)).toEqual(["mai trần", company]);
    expect(result.replacements.map(({ type }) => type)).toEqual(["person", "org"]);
    expect(JSON.parse(result.output)).toHaveLength(2);
  }
  expect(
    await matches(
      '{"vendor":"USB Controller","buyer":"Service Account","seller":"User Group","vendor_id":"red"}',
    ),
  ).toEqual([]);
  expect(await matches('{"seller":"жана михайлова","supplier":"Bièvre SARL"}')).toEqual([
    "жана михайлова",
    "Bièvre SARL",
  ]);
});

it("limits hyphenated trade names to explicit business contexts", async () => {
  const row = '{"seller":"König-Dürr","buyer":"Can Öz","label":"Yellow-Green"}';
  expect(await matches(row)).toEqual(["König-Dürr", "Can Öz"]);
  expect(
    await matches('{"buyer":"Read-Only","seller":"Third-Party","vendor":"Open-Source"}'),
  ).toEqual([]);
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((detector) => detector.type !== "org");
  expect((await scrub(row, { config: disabled })).output).toContain("König-Dürr");
});

it("recognizes bounded audit log actors without turning ordinary prose into names", async () => {
  for (const [prefix, name] of [
    ["approved by ", "maria  castell"],
    ["verarbeitet von ", "paulina knoll"],
    ["przetworzone przez ", "karolina klos"],
    ["submitted by ", "Sommerfeld AG"],
  ] as const) {
    expect(await matches("event: " + prefix + name + " | outcome=OK")).toEqual([name]);
  }
  expect(await matches('processed by "tali  zemir"')).toEqual(["tali  zemir"]);
  for (const sentence of [
    "created by copying files",
    "handled by the host.",
    "processed by bank transfer",
    "submitted by regular mail",
    "created by a different user",
  ]) {
    expect(await matches(sentence)).toEqual([]);
  }
});

it("uses a bracketed company to delimit contact requests", async () => {
  for (const prefix of ["Can you reach ", "Bitte kontaktieren Sie ", "Skontaktuj się z "]) {
    expect(await matches(prefix + "şaï  lãm (Sierra, Leone and Dale) now")).toEqual([
      "şaï  lãm",
      "Sierra, Leone and Dale",
    ]);
  }
  expect(await matches('Call "aya khan" [Hirsch GmbH].')).toEqual(["aya khan", "Hirsch GmbH"]);
  expect(await matches("Contact Technical Support (Skylark Ltd.)")).toEqual(["Skylark Ltd."]);
  for (const text of [
    "Cannot reach the server (timeout)",
    "Call Get Version [Read Only]",
    "Please contact the team (Research and Development)",
    "Message Import Handler (Access Group)",
  ])
    expect(await matches(text)).toEqual([]);
});

it("accepts unlisted names in a bounded audit log but withholds ambiguous machine roles", async () => {
  for (const prefix of ["INFO job=4 ", "[NOTICE] ", "09:45:12 work_id=7 "]) {
    expect(await matches(prefix + "executed by ysola  pinàr | count=0")).toEqual(["ysola  pinàr"]);
    expect(await matches(prefix + "executed by Document Processor | count=0")).toEqual([]);
  }
  expect(await matches('processed by "External Client"')).toEqual([]);
  expect(await matches("created by a simple script")).toEqual([]);
  expect(await matches("submitted by bank transfer")).toEqual([]);
});

it("recognizes complete invoice counterparties and stops before the next sentence", async () => {
  for (const [prefix, name] of [
    ["Billed to: ", "Sun, Brook and Green"],
    ["payment from ", "Adler Group"],
    ["Rechnung für ", "Linde GmbH & Co. KG"],
    ["Faktura dla ", "Rzecki Sp. z o.o."],
  ] as const) {
    expect(await matches(prefix + name + ". Archive requested.")).toEqual([name]);
  }
  expect(await matches("Bill to: User Group\nPayment to Access Group")).toEqual([]);
  expect(await matches("Invoice for installation. Call North LLC")).toEqual([]);
});

it("uses employment context only when there is separate evidence for a company", async () => {
  for (const [prefix, name, link, company] of [
    ["[case 28] ", "emilía duarte", "works at", "Byrd - Vega"],
    ["", "Banu  Aktaş", "arbeitet für", "Esche GmbH"],
    ["🧭 | ", "ivo van loy", "pracuje dla", "Migdał SKA"],
  ] as const) {
    expect(await matches(prefix + name + " " + link + " " + company + ".")).toEqual([
      name,
      company,
    ]);
  }
  expect(await matches("This fix works for Arden LLC.")).toEqual(["Arden LLC"]);
  expect(await matches("Debug Mode works for Mint Inc.")).toEqual(["Mint Inc"]);
  for (const input of [
    "Local Agent works for User Group",
    "The patch works for Read - Write",
    "sync works for all users",
  ]) {
    expect(await matches(input)).toEqual([]);
  }
});

it("retains the last dot of an abbreviated legal form inside the replacement", async () => {
  for (const name of ["Klon S.A.", "Bor Sp. p.", "Sonnen e.V.", "Trzcina Sp. z o.o."]) {
    expect(await matches("Bill to: " + name + "\nTotal: pending")).toEqual([name]);
    expect(await matches("Eva Rey works at " + name + ".")).toEqual(["Eva Rey", name]);
  }
});

it("requires company evidence in tenant, team and partner fields", async () => {
  for (const [prefix, name, suffix] of [
    ["X-Tenant: ", "Morrow Group", "\r\nX-Version: 2"],
    ['partner="', "Adler - Rauch", '" ready=true'],
    ['{"team":"', "Finch, Arno and Vale", '"}'],
    ["reseller: ", "Klar GmbH", "\nstatus: active"],
  ] as const) {
    expect(await matches(prefix + name + suffix)).toEqual([name]);
  }
  for (const name of [
    "Frontend",
    "demo-eu",
    "Admin-Console",
    "Customer Service",
    "Release Group",
    "Security Group",
    "Research and Development",
    "North - West",
    "Read - Write",
  ]) {
    expect(await matches('team="' + name + '"')).toEqual([]);
  }
});

it("recognizes participants in correspondence and dispute notices", async () => {
  for (const verb of ["replied to", "sent an email to", "schreibt an", "pisze do"]) {
    expect(await matches("> naya  terzi " + verb + " help@example.test: OK")).toEqual([
      "naya  terzi",
      "help@example.test",
    ]);
  }
  expect(await matches("Anya de Vries filed a complaint against Miro AG.")).toEqual([
    "Anya de Vries",
    "Miro AG",
  ]);
  expect(await matches("This script wrote to log file")).toEqual([]);
  expect(await matches("Backup Service sent a message to desk@example.test")).toEqual([
    "desk@example.test",
  ]);
  expect(await matches("Customer Support reported a problem with High-Contrast.")).toEqual([]);
});

it("recognizes strongly marked businesses in unquoted lists and service labels", async () => {
  for (const [prefix, name] of [
    ["  • ", "Mora and Sons"],
    ["service: ", "Verde SLU GmbH"],
    ["- label: ", "Bąk s.c."],
    ["otel.peer=web peer.service=", "Lake, Neal and Brown"],
  ] as const) {
    expect(await matches(prefix + name + "\r\nstatus=ok")).toEqual([name]);
  }
  for (const line of [
    "- Read and Write",
    "- North - South",
    "label: Update Group",
    "  ↳ Trace Viewer",
    "service=sync-engine",
    "account: SALES 12 KG",
  ]) {
    expect(await matches(line)).toEqual([]);
  }
});

it("limits process labels to roles that can be held by services", async () => {
  for (const label of ["Cloud Connector", "Archive Worker", "Metrics Collector"]) {
    for (const key of ["author", "reviewer", "assignee", "actor"]) {
      expect(await matches(JSON.stringify({ [key]: label }))).toEqual([]);
      expect(await matches(key + "=" + label + " status=ok")).toEqual([]);
    }
    for (const key of ["full_name", "company", "patient", "employee", "beneficiary"]) {
      expect(await matches(JSON.stringify({ [key]: label }))).toEqual([label]);
    }
    const company = label + " GmbH";
    expect(await matches(JSON.stringify({ author: company }))).toEqual([company]);
  }
});

it("retains corroborating information when an actor looks like a service", async () => {
  const record = 'reviewer="Archive Worker" full_name="archive worker"';
  expect(await matches(record)).toEqual(["Archive Worker", "archive worker"]);
  const line = 'reviewer="Email Worker" note="ask Worker"';
  expect(await matches(line)).toEqual(["Worker"]);
});

it("keeps a distant surname from rewriting one word of a recognized control", async () => {
  for (const [caption, name] of [
    ['menu="Current Branch"', "Alex Branch"],
    ['<button type="button">Insert Link</button>', "Ada Link"],
    ["<label>Access Key</label>", "Mina Key"],
    ['aria-label="Video Frame"', "Ola Frame"],
  ] as const) {
    const surname = name.split(" ")[1]!;
    const padding = "\nDEBUG result=OK".repeat(75);
    const input = caption + padding + '\nfull_name="' + name + '" note="' + surname + '"';
    expect(await matches(input)).toEqual([name, surname]);
  }
});

it("retains complete matches and names outside recognized captions", async () => {
  const record = 'menu="Current Branch" full_name="current branch"';
  expect(await matches(record)).toEqual(["Current Branch", "current branch"]);
  const company = '<label>Media Player</label> company="Media Player LLC"';
  expect(await matches(company)).toEqual(["Media Player", "Media Player LLC"]);
  const input = 'message="Current Branch" full_name="Alex Branch"';
  expect(await matches(input)).toEqual(["Branch", "Alex Branch"]);
  const longer = '<button>Video Frame Ltd</button>\nfull_name="Nina Frame"';
  expect(await matches(longer)).toEqual(["Video Frame Ltd", "Nina Frame"]);
  expect(await matches(longer.replace(" Ltd", " Archive"))).toEqual(["Frame", "Nina Frame"]);
});

it("scans the first argument of qualified calls, even after a log prefix", async () => {
  for (const prefix of ["", "trace: ", "INFO "]) {
    const call = prefix + 'Mail::Dispatcher.call(username: "rose4", phone: "3176021")';
    expect(await matches(call)).toEqual(["rose4", "3176021"]);
    expect(await matches(prefix + 'User::CreateJob.perform_later(token: "plum9")')).toEqual([
      "plum9",
    ]);
  }
  expect(await matches('mail::notify(city: "Gdynia")')).toEqual(["Gdynia"]);
  expect(await matches("let part = mail::send(46);")).toEqual([]);
});

it("preserves casts and job names while still scanning adjacent personal data", async () => {
  const sql = 'SELECT user::text, phone::varchar(30) FROM directory WHERE email="r@leaf.test"';
  expect(await matches(sql)).toEqual(["r@leaf.test"]);
  const job = 'Performing Mail::DispatchJob (Job ID: 3341) with arguments: full_name="Ana Castro"';
  expect(await matches(job)).toEqual(["Ana Castro"]);
});

it("does not interpret an arbitrary repeated colon as code", async () => {
  for (const input of [
    "ip:::1",
    "name::Smith",
    "email::text",
    "token::Secret()",
    "phone::+441234567890",
    "password: :secret",
  ]) {
    const [value] = await matches(input);
    expect(value, input).toContain(input.slice(input.lastIndexOf(":") + 1));
  }
});

it("reads the first nested key following a plain argument label", async () => {
  expect(await matches('params: full_name="Ana Castro" id=2')).toEqual(["Ana Castro"]);
  expect(await matches('Arguments: username: "rose4"')).toEqual(["rose4"]);
  expect(await matches('token="params: username=rose4"')).toEqual(["params: username=rose4"]);
});

it("reads the first field under a heading, keeping the heading and indented syntax", async () => {
  const name = "Lina Berg";
  for (const body of [
    'Details:\n  full_name: "Lina Berg"\n  status: active',
    'Patient:\r\n\t"full_name": "Lina Berg"\r\n\t"active": true',
    "Changes not staged for commit:\nfull_name=Lina Berg",
    "Error:\n  Context:\n    full_name: 'Lina Berg'",
    "Company:\n  seq=9\n  full_name: Lina Berg",
    "User:\n  status: online\n  full_name: Lina Berg",
  ])
    expect(await matches(body), body).toEqual([name]);
  expect(await matches("Address:\n  enabled=true\n  version: 5")).toEqual([]);
});

it("retains opaque multiline values and user labels that resemble assignments", async () => {
  for (const value of [
    "Cedar=lake91",
    "id=alice",
    "created_at=2025-01-01",
    "username=Alice92",
    "token=abc123",
  ]) {
    expect(await matches("password:\n  " + value), value).toEqual([value]);
  }
  expect(await matches("session_id:\nAmber:rose284")).toEqual(["Amber:rose284"]);
  expect(await matches("User:\n  id=alice")).toEqual(["id=alice"]);
  expect(await matches("User:\n  cole82: Good morning!")).toEqual(["cole82:"]);
  expect(await matches('Company:\n  "Anna": "employee"')).toEqual(["Anna"]);
  expect(await matches("Name:\n  Violet Park")).toEqual(["Violet Park"]);
});

it("reads an assignment after a diagnostic prefix even when both share a line", async () => {
  expect(await matches('Network Error: full_name="Lina Berg"')).toEqual(["Lina Berg"]);
  expect(await matches("08:33 Payment rejected: username=river84")).toEqual(["river84"]);
  expect(await matches('Info: password="abc123"')).toEqual(["abc123"]);
  expect(await matches("secret: user=tomjones")).toEqual(["user=tomjones"]);
  expect(await matches("password: id=abc")).toEqual(["id=abc"]);
  expect(await matches('message: owner="Build Worker"')).toEqual([]);
});
