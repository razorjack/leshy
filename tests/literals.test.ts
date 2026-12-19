import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const config = resolveConfig();
const matches = async (input: string) => {
  const result = await scrub(input, { config });
  return result.replacements.map((span) => input.slice(span.sourceStart, span.sourceEnd));
};

it("recognizes complete personal and company literals without consuming argument delimiters", async () => {
  const input = "📦 db.commit(72, 'elisabeth  von kraus', 'Mercado, Finn and Hunt', 'ok')";
  expect(await matches(input)).toEqual(["elisabeth  von kraus", "Mercado, Finn and Hunt"]);
  const result = await scrub(input, { config });
  expect(result.output).toMatch(/^📦 db\.commit\(72, '[^']+', '.+', 'ok'\)$/);
  expect(await matches('["Jana O’Neil", "Fern GmbH & Co. KG", "Ready"]')).toEqual([
    "Jana O’Neil",
    "Fern GmbH & Co. KG",
  ]);
  expect(await matches('{"previous":"alice klein","next":"Load Stats"}')).toEqual(["alice klein"]);
});

it("leaves ambiguous phrases, commands and field names alone", async () => {
  for (const value of [
    "Mark Read",
    "Grace Period",
    "Server Error",
    "Dark Theme",
    "Read - Write",
    "Open File",
    "Memory 128 KB",
    "Research and Development",
  ]) {
    expect(await matches('render("' + value + '", "status")')).toEqual([]);
  }
  expect(await matches('{"Elisabeth Kraus":"ok","label":"Company Name"}')).toEqual([]);
});

it("respects the source length of escaped apostrophes inside a literal", async () => {
  for (const literal of ["alice o''neil", "alice o\\'neil", "alice o’neil"]) {
    const row = "emit('" + literal + "', 'ok')";
    expect(await matches(row)).toEqual([literal]);
    expect((await scrub(row, { config })).output).toMatch(/^emit\('.+', 'ok'\)$/);
  }
  const nested = JSON.stringify({ error: JSON.stringify({ value: "alice klein" }) });
  const output = (await scrub(nested, { config })).output;
  expect(JSON.parse(JSON.parse(output).error).value).not.toContain("klein");
});

it("respects detector selection and complete key boundaries", async () => {
  const input = 'f("Elisabeth Kraus", "Sand GmbH")';
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((d) => d.type !== "person" && d.type !== "org");
  expect((await scrub(input, { config: disabled })).output).toBe(input);
  expect(await matches('{"metaValue":"alice klein","proto":"Elisabeth Kraus"}')).toEqual([]);
});

it("recognizes contact cards including an unlisted name and a company", async () => {
  const person = "dara  xu";
  const org = "Grove, Mota and Lee";
  const email = "staff@demo.test";
  for (const row of [
    "🪪\r\n " + person + "  \r\n" + org + " \r\nEngineer\r\nEmail: " + email,
    "Contact: " + person + " | " + org + " | " + email,
    "issue (" + person + "; " + org + "; " + email + ")",
  ])
    expect(await matches(row)).toEqual([person, org, email]);
});

it("keeps titles, sign-offs and unrelated neighboring lines out of signature names", async () => {
  for (const signoff of [
    "Warm regards",
    "Best wishes",
    "Thank you",
    "Technical Support",
    "Sales Manager",
  ]) {
    expect(await matches(signoff + "\nMica LLC\nhelp@demo.test")).toEqual([
      "Mica LLC",
      "help@demo.test",
    ]);
  }
  expect(await matches("Queue Depth\nImport - Export\nops@demo.test")).toEqual(["ops@demo.test"]);
});

it("starts a signature on the right line when another line resembles a name", async () => {
  for (const intro of ["---", "Thanks", "Sincerely", "Warm wishes"]) {
    const row = intro + "\nngọc hà\nVarda GmbH\ninfo@demo.test";
    expect(await matches(row)).toEqual(["ngọc hà", "Varda GmbH", "info@demo.test"]);
  }
});

it("keeps affiliations separate from the person or mailbox that precedes them", async () => {
  for (const org of [
    "Arendt-Kühn",
    "Mendes - Liu",
    "Aster and Sons",
    "Marín GmbH",
    "Dahl, Finn and O'Brian",
  ]) {
    expect(await matches('Delegated to "ina xu" [' + org + "]")).toEqual(["ina xu", org]);
    expect(await matches("Assigned to Hira Khan (" + org + ")")).toEqual(["Hira Khan", org]);
    expect(await matches('from <info@demo.test> → "' + org + '"')).toEqual(["info@demo.test", org]);
  }
});

it("leaves regions, groups and actions after a handoff intact", async () => {
  for (const label of [
    "DE",
    "EU-West",
    "Read-Only",
    "Read - Write",
    "User Group",
    "Research and Development",
    "Admin Console",
    "Import - Export",
  ]) {
    expect(await matches("Assigned to Hira Khan [" + label + "]")).toEqual(["Hira Khan"]);
    expect(await matches('<info@demo.test> -> "' + label + '"')).toEqual(["info@demo.test"]);
  }
});

it("still redacts real mailbox logins and preserves prepositions", async () => {
  expect(await matches("forward from <x@demo.test>")).toEqual(["x@demo.test"]);
  expect(await matches("from_west <x@demo.test>")).toEqual(["from_west", "x@demo.test"]);
  expect(await matches("username=from")).toEqual(["from"]);
});

it("recognizes transition parties and keeps technical settings separate", async () => {
  for (const arrow of [" / ", " → ", " -> ", " ↔ "]) {
    const row = '📎 description="alice hart' + arrow + 'Lake - Benoit"';
    expect(await matches(row)).toEqual(["alice hart", "Lake - Benoit"]);
    expect((await scrub(row, { config })).output).toContain(arrow);
    expect(await matches("Grove AG" + arrow + "elisabeth müller")).toEqual([
      "Grove AG",
      "elisabeth müller",
    ]);
    expect(await matches("Grove AG" + arrow + "Upload Queue")).toEqual(["Grove AG"]);
    expect(await matches("Save Draft" + arrow + "Research and Development")).toEqual([]);
  }
});

it("does not treat a bare environment after a slash as a party", async () => {
  expect(await matches("Fenna Grove / dev")).toEqual([]);
  expect(await matches("Alice Reed / Fuchs-Silva")).toEqual(["Alice Reed", "Fuchs-Silva"]);
});

it("recognizes an explicit legal name when the field does not identify a party", async () => {
  for (const [input, text] of [
    ['{"subject":"amber port gmbh","priority":1}', "amber port gmbh"],
    ["<label>Żółta Brama Sp. z o.o.</label>", "Żółta Brama Sp. z o.o."],
    ["seq;detail;cost\n7;O’Neill & Lake Ltd.;15", "O’Neill & Lake Ltd."],
    ["+ Herbst 9 GmbH\r\n- unknown", "Herbst 9 GmbH"],
    ["Subject: System Alert LLC | ref=77", "System Alert LLC"],
    ["Error: Aster GmbH & Co. KG\n    at send", "Aster GmbH & Co. KG"],
  ] as const) {
    expect(await matches(input)).toEqual([text]);
  }
});

it("keeps codes, units, test steps and adjacent arguments separate from company names", async () => {
  for (const value of ["Region SE", "Capacity 12 KB", "Unit 5 KG", "GmbH & Co. KG", "Pty Ltd."]) {
    expect(await matches(JSON.stringify({ detail: value }))).toEqual([]);
  }
  expect(await matches("retry(4, 'Ana Martín', 'Lake LLC')")).toEqual(["Ana Martín", "Lake LLC"]);
  expect(await matches("test.ts > should render Lake LLC | done")).toEqual([]);
  expect(await matches('{"subject":"Sent to Lake LLC"}')).not.toContain("Sent to Lake LLC");
  const disabled = resolveConfig();
  disabled.detectors = disabled.detectors.filter((detector) => detector.type !== "org");
  const input = '{"subject":"River GmbH"}';
  expect((await scrub(input, { config: disabled })).output).toBe(input);
});
