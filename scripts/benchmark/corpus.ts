import { fakerFor } from "../../src/core/generate/faker.ts";

type Locale = "en" | "pl" | "de";
export type Split = "calibration" | "test";
export interface Gold {
  start: number;
  end: number;
  type: string;
}

export interface Example {
  id: string;
  locale: Locale;
  format: string;
  input: string;
  gold: Gold[];
}

const phrases = {
  en: [
    "Please call",
    "Delivery failed for",
    "I cannot sign in.",
    "Has my order shipped?",
    "Send to",
    "works at",
  ],
  pl: [
    "Proszę o kontakt z",
    "Nieudana dostawa dla",
    "Nie mogę się zalogować.",
    "Czy wysłano zamówienie?",
    "Wyślij na adres",
    "pracuje w",
  ],
  de: [
    "Bitte anrufen",
    "Zustellung fehlgeschlagen für",
    "Ich kann mich nicht anmelden.",
    "Ist meine Bestellung unterwegs?",
    "Senden an",
    "arbeitet bei",
  ],
} as const;

export const fieldsFor = (locale: Locale, seed: number) => {
  const faker = fakerFor(seed, locale);
  const name = faker.person.firstName() + " " + faker.person.lastName();
  const address = [
    faker.location.streetAddress(),
    faker.location.zipCode(),
    faker.location.city(),
  ].join(" ");
  return {
    name,
    upper: name.toUpperCase(),
    spaced: name.toLowerCase().replaceAll(" ", "   "),
    address,
    org: faker.company.name(),
    email: "contact" + seed + "@mail.test",
    ip: "10.8.2." + ((seed % 240) + 1),
  };
};

type Fields = ReturnType<typeof fieldsFor>;
const types: Record<keyof Fields, string> = {
  name: "person",
  upper: "person",
  spaced: "person",
  address: "address",
  org: "org",
  email: "email",
  ip: "ip",
};

// Annotate while rendering so identical values and changed spellings each have their own offset.
export const render = (template: string, fields: Fields) => {
  let input = "";
  const gold: Gold[] = [];
  for (const part of template.split(/(\{\w+\})/)) {
    if (!/^\{\w+\}$/.test(part)) {
      input += part;
      continue;
    }
    const key = part.slice(1, -1) as keyof Fields;
    if (!Object.hasOwn(fields, key)) throw new Error("Unknown placeholder " + part);
    const start = input.length;
    input += fields[key];
    gold.push({ start, end: input.length, type: types[key] });
  }
  return { input, gold };
};

const templates = (locale: Locale, split: Split, index: number): Record<string, string> => {
  const [call, failure, issue, question, ship, employer] = phrases[locale];
  const id = { en: 7100, pl: 7200, de: 7300 }[locale] + index;
  const time = "10:" + String(index).padStart(2, "0");
  if (split === "calibration")
    return {
      keyed: '{"name":"{name}","email":"{email}","company":"{org}"}',
      ruby: "#<User id: " + id + ', full_name: "{name}", address: "{address}">',
      log: time + " WARN " + failure + " {name} ip={ip}",
      exception: "RuntimeError: " + call + " {name} ({org})",
      chat: "{name}: " + issue,
      transcript: time + " {name}: " + question,
      message: '{"note":"{name}: ' + issue + '"}',
      repeated: 'name="{name}" msg="{upper}: ' + issue + '"',
      spacing: '{"name":"{name}","note":"{spaced}: ok"}',
      freeform: "{name} " + employer + " {org}.",
      postal: ship + " {address}",
      sql: "INSERT INTO users VALUES (" + id + ", '{name}', '{email}');",
      neutral: '{"assignee":"{name}","note":"' + ship + ' {address}"}',
      label:
        ["User Agent", "Last Login", "Customer Name", "Retry Count", "Bad Request"][index % 5] +
        ": unknown " +
        id,
      trace: "ArgumentError: invalid status at app/jobs/retry.rb:" + id,
      metadata: '{"id":' + id + ',"status":"pending","created_at":"2025-01-03T' + time + ':00Z"}',
    };
  return {
    keyed: '{"account":{"company":"{org}","fullName":"{name}","user_email":"{email}"}}',
    ruby: "{:id => " + id + ', :address => "{address}", :name => "{name}"}',
    log: "2025-03-13T" + time + ":00Z ERROR remote={ip} " + call + " {name}",
    exception: "DeliveryError: " + failure + " {name} / {org}\n  at deliver.rb:42",
    chat: "{name}: " + question + " #" + id,
    transcript: "[" + time + "] {name}: " + issue,
    message: '{"messages":["{name}: ' + question + '","Agent: OK"]}',
    repeated: '{"requester":{"name":"{name}"},"messages":["{upper}: ' + question + '"]}',
    spacing: 'full_name="{name}" note="{spaced}: ' + issue + '"',
    freeform: call + " {name}, {org}.",
    postal: "INFO #" + id + " | " + ship + " {address}.",
    sql: "COPY contacts FROM stdin;\n" + id + "\t{name}\t{email}\n\\.",
    neutral: '{"owner":"{name}","detail":"' + failure + ' {address}"}',
    label:
      [
        "Access Denied",
        "Service Unavailable",
        "Product Owner",
        "Invalid Request",
        "First Attempt",
        "Current User",
        "Job Queue",
        "Server Error",
      ][index % 8] +
      ": retry " +
      id,
    trace: "ActiveRecord::RecordNotFound: id=" + id + "\n  app/models/user.rb:72:in find",
    metadata: "level=info request_id=" + id + ' duration_ms=32 msg="Cache hit" at=' + time,
  };
};

export const corpus = (split: Split): Example[] => {
  const examples: Example[] = [];
  let seed = split === "calibration" ? 10000 : 20000;
  const count = split === "calibration" ? 10 : 40;
  for (const locale of ["en", "pl", "de"] as const) {
    for (let index = 0; index < count; index++) {
      for (const [format, template] of Object.entries(templates(locale, split, index))) {
        const fields = fieldsFor(locale, seed++);
        examples.push({
          id: [locale, index, format].join("-"),
          locale,
          format,
          ...render(template, fields),
        });
      }
    }
  }
  return examples;
};
