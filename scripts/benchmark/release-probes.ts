/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { scrub } from "../../src/core/engine.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";

// Each marker brackets a literal fragment that should disappear everywhere in
// the output. Markers are removed before inference. See docs/evaluation/release-audit.md.
const probes = {
  "id-email": '{"email":"elena.cho@mail.test","status":"sent","id":"<<elena.cho@mail.test>>"}',
  "id-phone": '{"user_id":"<<202-555-0183>>","external_id":"<<8.8.4.4>>"}',
  "mixed-mail": '{"email":"<<elena.cho@mail.test>>, support@corp.example"}',
  "mixed-name": '{"full_name":"<<Elena Cho>> (192.0.2.1)"}',
  "local-mac": '{"mac":"<<02:42:ac:11:00:02>>","device_mac":"<<DA:91:0A:7C:3B:28>>"}',
  "quoted-null": '{"last_name":"<<Null>>"}',
  "full-width": '{"phone":"<<２０２５５５０１８３>>"}',
  "vanity-phone": '{"phone":"1-800-<<ELENACHO>>"}',
  "multiple-ssns": '{"ssn":"<<123456789>>, 219-09-9999"}',
  "phone-array": '{"phone":["<<2025550183>>","<<2025550136>>"]}',
  "numeric-array": '{"phones":[2025550183,<<2025550184>>]}',
  "birthday-array": '{"dob":["<<1986-08-03>>","<<1991-04-04>>"]}',
  geojson: '{"type":"Feature","geometry":{"type":"Point","coordinates":[-122.4194,<<37.7749>>]}}',
  "embedded-log": '{"message":"dob=<<1986-08-03>> phone=<<2025550183>>"}',
  "embedded-json": String.raw`{"body":"{\"dob\":\"<<1986-08-03>>\",\"phone\":\"<<2025550183>>\",\"email\":\"elena.cho\\u0040mail.test\"}"}`,
  "embedded-url":
    '{"url":"https://shop.test/?phone=<<2025550183>>&dob=<<1986-08-03>>&email=elena.cho%40mail.test"}',
  "rails-query": "GET /?user[phone]=<<2025550183>>&user[dob]=<<1986-08-03>>",
  "encoded-query": "GET /?user%5Bphone%5D=<<2025550183>>&user%5Bdob%5D=<<1986-08-03>>",
  "email-url": '{"query":"<<xx471%40mail.test>>"}',
  "email-json": String.raw`{"query":"<<xx471\u0040mail.test>>"}`,
  "email-html": '{"query":"<<xx471&#64;mail.test>>"}',
  "email-apostrophe": `{"message":"<<jane.o'>>brien@mail.test"}`,
  "email-unicode": '{"contact":"<<zoë@corp.test>>"}',
  "dot-key":
    '{"user.name":"quinn","user.dob":"<<1979-04-06>>","user.login":"teapot42","user.phone":"2025550183"}',
  "date-label": "Date of birth: <<1986-08-03>>",
  "date-words": "DOB: 15 <<March 1986>>",
  "ssn-label": "Social Security Number: <<123456789>>",
  "de-keys":
    '{"vorname":"anja","nachname":"<<weber>>","geburtsdatum":"<<1980-04-19>>","plz":"<<10115>>","ort":"potsdam"}',
  "pl-label": "Data urodzenia: <<1986-08-03>>",
  "pl-keys":
    '{"imię":"paula","nazwisko":"zając","telefon":"<<600123456>>","ulica":"Żurawia","nr_domu":"45"}',
  "phone-fields":
    '{"fax":"<<2025550183>>","telephone":"2025550184","msisdn":"<<12025550123>>","telNo":"<<2025550111>>"}',
  "compact-phone": '{"message":"Call <<2025550183>> or text <<2025550123>>"}',
  "grouped-phone": "phone=+49 30 <<12345678>>",
  "phone-repeat": '{"phone":"2025550183","note":"callback <<2025550183>>"}',
  "ssn-repeat": '{"ssn":"123456789","note":"verify <<123456789>>"}',
  "date-repeat": '{"dob":"1986-08-03","note":"born <<1986-08-03>>"}',
  "iban-spaces": "IBAN: PL61 <<1090 1014 0000 0712 1981 2874>>",
  "iban-case": '{"message":"Your IBAN is <<de89370400440532013000>>"}',
  "card-period": "Payment for <<4111111111111111>>.",
  "ipv4-period": '{"message":"<<123.45.67.89>>."}',
  "ipv6-period": "<<2001:4860:4860::8888>>.",
  "ipv6-colon": "client:<<2001:4860:4860::8888>>",
  "us-postcode": "Send to 74 Orchard Street, Apt 5C, Boston, MA <<02114>>.",
  "de-postcode": "Berliner Straße 45, <<12345>> Frankfurt am Main",
  "pl-unit": "ul. 3 Maja <<21 m. 7>>, 00-001 Warszawa",
  speaker: '{"messages":["<<Stella Ptak>>: Czy wysłano zamówienie?","Agent: OK"]}',
  organization:
    "DeliveryError: Nieudana dostawa dla Prokles Kula / <<Kłosowski>> Sp. p.\n  at deliver.rb:42",
  "windows-path": String.raw`C:\Users\elena<<.cho>>\source\Orders.cs:line 33`,
  "home-path": '{"path":"/Users/e_cho42/Dev/leshy/src/file.ts","cwd":"/home/<<e_cho42>>"}',
  sql: "INSERT INTO users (username, dob, phone, ssn) VALUES ('<<xx_312>>', '<<1986-08-03>>', '<<2025550183>>', '<<123456789>>');",
  "rails-binds":
    'SELECT * FROM users WHERE "users"."dob" = $1 AND "users"."phone" = $2  [["dob", "<<1986-08-03>>"], ["phone", "<<2025550183>>"]]',
  csv: "dob,phone,ssn,email\n<<1986-08-03>>,<<2025550183>>,<<123456789>>,elena.cho@mail.test\n<<1981-05-04>>,<<2025550187>>,<<219091234>>,marta.silva@mail.test",
  xml: "<patient><phone><<2025550183>></phone><dob><<1986-08-03>></dob><ssn><<123456789>></ssn></patient>",
  yaml: "phone:\n  - <<2025550183>>\n  - <<2025550187>>",
  "audit-log": '{"field":"phone","old":"<<2025550183>>","new":"<<2025550187>>"}',
  "key-value": '{"key":"dob","value":"<<1986-08-03>>"}',
  "json-patch": '[{"op":"replace","path":"/dob","value":"<<1986-08-03>>"}]',
  "health-identity":
    '{"patient_id":"<<P-539104>>","mrn":"<<HX048125>>","insurance_number":"<<PL541986>>","passport_number":"<<AB3954123>>","drivers_license":"D1234567","national_id":"<<AR927856>>"}',
  school:
    '{"student_id":"<<ST-884721>>","student_number":"<<9381762>>","school":"Oak Hill Elementary","guardian":"tgr321","grade":"6"}',
  "bank-account":
    '{"routing_number":"021000021","bank_account":"<<0173382476>>","account_number":"041295873","card_last4":"2317"}',
  device:
    '{"license_plate":"B XY 9384","vin":"<<1M8GDM9AXKP042788>>","imei":"<<354099001761481>>","serial_number":"<<SN58293J7>>"}',
};

const config = resolveConfig();
const gliner = await loadGlinerNode(config.semantic.model);
const semantic = (input: string) =>
  detectSemantic(input, config.detectors, gliner, config.semantic.threshold);

const inspect = async (marked: string) => {
  const fragments = Array.from(marked.matchAll(/<<(.*?)>>/g), (match) => match[1]!);
  const input = marked.replace(/<<|>>/g, "");
  if (!fragments.length) throw new Error("Missing probe fragment");
  const rules = await scrub(input, { config });
  const full = await scrub(input, { config, semantic });
  const unchanged = full.replacements.filter(
    (span) => span.fake === input.slice(span.sourceStart, span.sourceEnd),
  );
  return {
    rules: fragments.filter((fragment) => rules.output.includes(fragment)),
    full: fragments.filter((fragment) => full.output.includes(fragment)),
    unchanged: unchanged.map((span) => span.fake),
    output: full.output,
  };
};

let rulesLeaks = 0;
let fullLeaks = 0;
for (const [name, marked] of Object.entries(probes)) {
  const findings = await inspect(marked);
  if (findings.rules.length) rulesLeaks++;
  if (findings.full.length) fullLeaks++;
  console.log(JSON.stringify({ name, ...findings }));
}
console.log("Cases retaining at least one marked fragment", {
  cases: Object.keys(probes).length,
  rules: rulesLeaks,
  full: fullLeaks,
});
