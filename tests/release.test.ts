import { expect, it } from "vite-plus/test";
import { scrub } from "../src/core/engine.ts";
import { resolveConfig } from "../src/core/config.ts";

import { probes, probeInput } from "./fixtures/release.ts";
const config = resolveConfig();

for (const [name, marked] of Object.entries(probes)) {
  it("removes marked fragments in " + name, async () => {
    const { input, fragments } = probeInput(marked);
    const { output, replacements } = await scrub(input, { config });
    for (const fragment of fragments) expect(output).not.toContain(fragment);
    for (const span of replacements)
      expect(span.fake).not.toBe(input.slice(span.sourceStart, span.sourceEnd));
    if (input.startsWith("{") || input.startsWith("["))
      expect(() => JSON.parse(output)).not.toThrow();
  });
}

const clean = async (input: string) => (await scrub(input, { config })).output;

it("never reports unchanged or forbidden generator output as a replacement", async () => {
  const input = '{"phone":"２０２５５５０１８３","mobile":"1-800-ELENACHO"}';
  const output = await clean(input);
  expect(output).not.toMatch(/２０２|ELENACHO/);
  for (const constant of ["Lee", "'", "same"]) {
    const custom = resolveConfig({
      detectors: [
        {
          id: "bad",
          type: "bad",
          kind: "key",
          enabled: true,
          label: "Bad",
          keys: /^bad$/,
          generate: () => constant,
        },
      ],
    });
    const result = await scrub("bad=Lee bad=Kay bad=Kay", { config: custom });
    const [first, second, repeat] = result.replacements;
    expect(result.output).not.toMatch(/Lee|Kay|'/);
    expect(first?.fake).not.toBe(second?.fake);
    expect(second?.fake).toBe(repeat?.fake);
  }
});
it("keeps numbers and ISO birthdays valid", async () => {
  const output = await clean('{"ssn":123456789,"date_of_birth":"1980-12-03T00:00:00.000Z"}');
  expect(JSON.parse(output)).toMatchObject({ ssn: expect.any(Number) });
  expect(output).toContain("T00:00:00.000Z");
  expect(output).not.toContain("1980-12-03");
});

it("protects only the synthetic member of mixed fields", async () => {
  const output = await clean(
    '{"email":"elena.cho@mail.test, support@corp.example","full_name":"Elena Cho (192.0.2.1)"}',
  );
  expect(output).not.toMatch(/elena/i);
  expect(output).toContain("support@corp.example");
  expect(output).toContain("192.0.2.1");
  expect(await clean('name="Anna Kowalska" email=anna.kowalska@corp.example')).not.toContain(
    "anna.kowalska",
  );
});
it("separates a display name from its linked mailbox", async () => {
  for (const key of ["name", "email", "recipient"]) {
    const input = JSON.stringify({ [key]: "Elena Cho <elena.cho@corp.example>" });
    const output = await clean(input);
    expect(output).not.toMatch(/elena|cho|corp/i);
    const start = input.indexOf("corp.example");
    const semantic = async () => [
      {
        start,
        end: start + 12,
        text: "corp.example",
        type: "org",
        detector: "org",
        source: "semantic" as const,
        score: 0.6,
      },
    ];
    expect((await scrub(input, { config, semantic })).output).toBe(output);
    expect(JSON.parse(output)[key]).toMatch(/^\S+ \S+ <\S+@\S+\.example>$/);
  }
});

it("keeps database keys without protecting contact details or real local MACs", async () => {
  const output = await clean(
    "id=42 user_id=a@b.test external_id=202-555-0183 mac=02:42:ac:11:00:02",
  );
  expect(output).toContain("id=42");
  expect(output).not.toMatch(/a@b|202-555|02:42/);
});
it("covers every digit group of phone numbers under user IDs", async () => {
  for (const input of ['{"user_id":"202 555 0183"}', "user_id=202 555 0183"]) {
    const { replacements } = await scrub(input, { config });
    expect(replacements).toHaveLength(1);
    expect(replacements[0]?.sourceStart).toBe(input.indexOf("202"));
    expect(replacements[0]?.sourceEnd).toBe(input.indexOf("0183") + 4);
  }
});

it("replaces isolated numeric repeats but leaves timestamps intact", async () => {
  const output = await clean(
    'dob=1986-08-03 phone=2025550183 note="born 1986-08-03 call 2025550183" created_at=1986-08-03T00:00:00Z',
  );
  expect(output.split(" created_at")[0]).not.toMatch(/1986-08-03|2025550183/);
  expect(output).toContain("created_at=1986-08-03T00:00:00Z");
});
it("handles terminal punctuation, Unicode mailboxes and international formats", async () => {
  for (const literal of [
    "4111111111111111",
    "123.45.67.89",
    "2001:4860:4860::8888",
    "zoë@corp.test",
    "jane.o'brien@mail.test",
    "de89370400440532013000",
    "PL61 1090 1014 0000 0712 1981 2874",
  ]) {
    const output = await clean(literal + ".");
    expect(output).not.toContain(literal);
    expect(output).toMatch(/\.$/);
    expect(output).not.toMatch(/jane|NaN/);
  }
  expect(await clean("phone=+49 30 12345678")).not.toContain("12345678");
  expect(await clean("call 2025550183")).not.toContain("2025550183");
  const flags = "is_cancelled=1 cell_count=500 zip_compression=2 addressable=23";
  expect(await clean(flags)).toBe(flags);
});
it("limits localized aliases and NIP to the selected packs", async () => {
  const input = "telefon=600123456 geburtsdatum=1986-08-03 NIP 1234563218";
  expect(await clean(input)).not.toMatch(/600123456|1986-08-03|1234563218/);
  expect((await scrub(input, { config: resolveConfig({ countries: ["us"] }) })).output).toBe(input);
});
it("scrubs identity fields without changing database joins", async () => {
  const output = await clean(
    "id=456 student_id=ST-12345 mrn=HX048125 account_number=987654321 device_id=90739a43-427b-431f-87cd-12b3dc824cba",
  );
  expect(output).toContain("id=456");
  expect(output).not.toMatch(/ST-12345|HX048125|987654321|90739a43/);
});
it("tracks member and device identifiers in unlabelled notes", async () => {
  const input =
    '{"member_id":"MC-52210","serial_number":"SN58293J7","note":"MC-52210 SN58293J7","guardian_name":"Elena Cho","school_id":42}';
  const record = JSON.parse(await clean(input));
  expect(record.note).toBe(record.member_id + " " + record.serial_number);
  expect(record.note).not.toMatch(/MC-52210|SN58293J7/);
  expect(record.guardian_name).not.toContain("Elena");
  expect(record.school_id).toBe(42);
});

it("carries key context to scalars, paths and labels", async () => {
  const input =
    '{"phone":["2025550183","2025550184"],"dob":["1982-03-01","1987-04-04"],"coordinates":[[-122.4194,37.7749],[12.345,67.890]],"last_name":"Null","child":null}';
  const output = await clean(input);
  expect(output).not.toMatch(/202555|1982|1987|122\.4194|37\.7749|12\.345|67\.890|Null/);
  expect(JSON.parse(output)).toMatchObject({ child: null });
  expect(await clean("GET /?user[phone]=2025550183&user[dob]=1986-08-03")).not.toMatch(
    /202555|1986/,
  );
  expect(await clean("DOB: 15 March 1986")).not.toContain("March");
  expect(await clean('{"ssn":"123456789, 219-09-9999"}')).not.toMatch(/123456789|219-09/);
});
it("remaps encoded mail and embedded fields to the source offsets", async () => {
  for (const encoded of ["%40", "\\u0040", "&#64;"]) {
    const output = await clean('😀 {"query":"xx471' + encoded + 'mail.test"}');
    expect(output).not.toContain("xx471");
    expect(output).toContain(encoded);
    expect(output).toMatch(/^😀 \{"query":"/);
  }
  const inner = JSON.stringify({ dob: "1986-08-03", phone: "2025550183" });
  const output = await clean(JSON.stringify({ body: inner }));
  expect(output).not.toMatch(/1986-08-03|2025550183/);
  expect(JSON.parse(JSON.parse(output).body)).toHaveProperty("dob");
  expect(await clean("GET /?user%5Bdob%5D=1986-08-03")).not.toContain("1986-08-03");
});
it("uses positional metadata without changing record structure", async () => {
  const csv = 'name,phone,dob\r\n"Cho, Elena",2025550183,1986-08-03';
  const output = await clean(csv);
  expect(output).toMatch(/^name,phone,dob\r\n"[^"]+",\d+,\d{4}-\d{2}-\d{2}$/);
  expect(output).not.toMatch(/Cho|2025550183|1986-08-03/);
  expect(await clean("dob\tphone\n1986-08-03\t2025550183")).not.toContain("1986-08-03");
  const sql = "INSERT INTO users (dob, id) VALUES ('1986-08-03', 42), ('1989-12-01', 51)";
  expect(await clean(sql)).toMatch(
    /^INSERT INTO users \(dob, id\) VALUES \('[^']+', 42\), \('[^']+', 51\)$/,
  );
  expect(await clean(sql)).not.toMatch(/1986-08-03|1989-12-01/);
  expect(await clean("INSERT INTO users (dob,id) VALUES ('1986-08-03')")).toContain("1986-08-03");
});
it("changes home accounts without modifying the rest of the trace", async () => {
  expect(await clean("/home/echo42/src/tasks.rb:33")).toMatch(
    /^\/home\/(?!echo42)[^/]+\/src\/tasks.rb:33$/,
  );
});
it("covers postal components and chat speakers without generic labels", async () => {
  for (const address of [
    "Berliner Straße 45, 12345 Frankfurt am Main",
    "ul. 3 Maja 21 m. 7, 00-001 Warszawa",
    "74 Orchard Street, Apt 5C, Boston, MA 02114",
    "skwer Czech 41b 77-329 Inowrocław",
  ]) {
    const result = await scrub(address, { config });
    expect(result.replacements[0]?.sourceEnd).toBe(address.length);
  }
  expect(await clean('{"messages":["Stella Ptak: ok","Bad Request: retry"]}')).not.toContain(
    "Stella",
  );
  expect(await clean('{"messages":["Bad Request: retry"]}')).toContain("Bad Request");
});
it("manual selections override preservation for this document only", async () => {
  const input = "id=11421 another 11421 and a@b.test";
  const manual = resolveConfig({}, { redact: ["11421", "a@b"] });
  const { output } = await scrub(input, { config: manual });
  expect(output).not.toMatch(/11421|a@b|test/);
  expect(output.split(" ")[0]?.slice(3)).toBe(output.split(" ")[2]);
  expect(await clean(input)).toContain("11421");
});
it("finds the end of grouped IBANs and includes phone extensions", async () => {
  const payment = await clean("IBAN PL61 1090 1014 0000 0712 1981 2874 paid");
  expect(payment).not.toContain("1090 1014");
  expect(payment.endsWith(" paid")).toBe(true);
  expect(await clean("Call 202-555-0183 ext. 4921")).not.toMatch(/202-555|4921/);
});
it("preserves separators next to protected regions and avoids changing field names", async () => {
  const output = await clean('{"name":"Elena Cho (192.0.2.1)","city":"city"}');
  expect(output).toContain(' (192.0.2.1)"');
  expect(output).toContain('"city":');
  expect(await clean('{"ssn":"123456789 219-09-9999"}')).not.toContain("123456789");
  expect(await clean("Current User: retry 7105")).toBe("Current User: retry 7105");
});
it("prefers known identities when the model assigns the same text a different type", async () => {
  const input = 'name="Elena Cho" note="Elena Cho"';
  const start = input.lastIndexOf("Elena");
  const { replacements } = await scrub(input, {
    config,
    semantic: async () => [
      {
        text: "Elena Cho",
        start,
        end: start + 9,
        type: "org",
        detector: "org",
        score: 0.87,
        source: "semantic",
      },
    ],
  });
  expect(replacements).toHaveLength(2);
  expect(replacements[0]?.fake).toBe(replacements[1]?.fake);
});
