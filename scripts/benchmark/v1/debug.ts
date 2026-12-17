import { fieldsFor, render, type Example } from "../corpus.ts";

const language = {
  en: [
    "Signed by",
    "Please forward this to",
    "New delivery address",
    "still cannot connect",
    "Approved",
    "Service unavailable",
  ],
  pl: [
    "Podpisano",
    "Proszę przekazać do",
    "Nowy adres dostawy",
    "nadal nie mogę się połączyć",
    "Zatwierdzono",
    "Usługa niedostępna",
  ],
  de: [
    "Unterschrieben von",
    "Bitte weiterleiten an",
    "Neue Lieferadresse",
    "ich kann mich noch immer nicht verbinden",
    "Genehmigt",
    "Dienst nicht verfügbar",
  ],
} as const;

const templates = (locale: Example["locale"], id: number) => {
  const [signed, forward, address, issue, approved, down] = language[locale];
  const frames = Array.from(
    { length: 6 },
    (_, i) => "    at Queue.flush (src/queue.ts:" + (i + 17) + ":9)",
  ).join("\n");
  return {
    nested: '{"event":"undo","changes":[{"before":{"full_name":"{name}","company":"{org}"}}]}',
    escaped: JSON.stringify({
      payload: JSON.stringify({ text: signed + " {name}", from: "{org}" }),
    }),
    broken: '{"ok":false,"detail":"' + address + ": {address}",
    exception: "DispatchError: " + forward + " {name} ({org})\n" + frames,
    log: "[pool-" + id + "] retry FAILED | " + signed + " {name} | " + approved + "=false",
    thread: "[08:17] {name} > " + issue + "\n[08:19] Support > Retry?\n[08:23] {name} > OK",
    sql:
      "UPDATE tickets SET note = '" +
      signed +
      " {name}' WHERE client = '{org}' AND id = " +
      id +
      ";",
    csv: 'recipient,location,status\n"{name}","{address}",queued',
    trace: "POST /orders/" + id + " HTTP/2\nX-Forwarded-User: {name}\nX-Tenant: {org}",
    diff: "- owner: null\n+ owner: {name}\n+ destination: {address}",
    prose: forward + " {name}. " + address + ": {address}.",
    repeat: "customer={name}\nWARN " + signed + " {upper} / {org}",
    xml: "<shipment><to>{address}</to><ref>" + id + "</ref><by>{org}</by></shipment>",
    mixed:
      "Fwd: " +
      issue +
      "\n" +
      signed +
      " {name}\n" +
      language[locale === "en" ? "pl" : "en"][2] +
      ": {address}",
    headers: "HTTP/2 503 " + down + "\nRetry-After: " + id + "\nCache-Control: no-store",
    stack:
      "TypeError: Cannot read properties of null (reading 'name')\n    at User.save (users.ts:" +
      id +
      ":3)\n" +
      frames,
    migration: "ALTER TABLE queue_" + id + " ADD COLUMN full_name TEXT DEFAULT NULL;",
    config:
      '{"owner":null,"label":"' + address + '","timeout":' + id + ',"class":"Account Manager"}',
    build: "Release Candidate " + id + " | Merge Request | " + approved + " | Build Status: Passed",
    status: "[worker-" + id + "] Broken Pipe: " + down + " (Connection Reset)",
  };
};

export const debugCorpus = () => {
  const examples: Example[] = [];
  let seed = 30000;
  for (const locale of ["en", "pl", "de"] as const) {
    for (let i = 0; i < 10; i++) {
      for (const [format, template] of Object.entries(templates(locale, seed))) {
        const fields = fieldsFor(locale, seed++);
        examples.push({
          id: [locale, i, format].join("-"),
          locale,
          format,
          ...render(template, fields),
        });
      }
    }
  }
  return examples;
};
