import { fieldsFor, render, type Example } from "../benchmark/corpus.ts";
import type { Case, Templates } from "./data.ts";

const contexts = {
  en: ["Contact", "sent a message to", "works for", "Deliver to"],
  pl: ["Kontakt", "wysyła wiadomość do", "pracuje w", "Adres dostawy"],
  de: ["Kontakt", "schreibt an", "arbeitet bei", "Lieferanschrift"],
} as const;

const logs: Templates = (locale, index) => {
  const [contact, wrote, works, ship] = contexts[locale];
  const label = [
    "Job Title",
    "Build Status",
    "Max Size",
    "Grace Period",
    "Delta Time",
    "User Agent",
  ][index % 6];
  return {
    worker: "WARN task=" + index + ' actor="{name}" team="{org}" duration=33ms',
    exception:
      "InvalidRecipient: " + contact + " {name} <{email}>\n    at Consumer.run (queue.js:38:8)",
    payload: JSON.stringify({
      event: "updated",
      changes: [
        ["buyer", "{name}"],
        ["seller", "{org}"],
      ],
    }),
    nestedLog: JSON.stringify({
      data: JSON.stringify({ ref: index, text: contact + ': "{name}" <{email}>' }),
    }),
    escaped: JSON.stringify({ message: 'PATCH partner="{org}" contact="{name}"' }),
    ticket: "[#" + index + "] {name} " + works + " {org}.",
    reply: "> {name} " + wrote + " {email}: OK",
    timeline: "09:48 {name}: Looks good.\n09:49 Support: confirmed.",
    comment: "// " + contact + ": {name} | {org} | {email}",
    inline: '<a href="mailto:{email}" title="{name}">{name}</a>',
    container: "pod/" + index + " | " + ship + ": {address} | " + contact + ": {name}",
    list: "- label: {org}\n  assignee: {name}\n  enabled: true",
    record: "Person(id=" + index + ", display='{name}', employer='{org}')",
    sql: "UPDATE contacts SET full_name='{name}', email='{email}' WHERE id=" + index + ";",
    tab: "seq\tcontact\tcompany\n" + index + "\t{name}\t{org}",
    webhook: "POST /events/" + index + "\r\nX-Actor: {name}\r\nX-Tenant: {org}\r\n",
    negative: label + ": pending (attempt " + index + ")",
    stack: "Unhandled Promise Rejection\n    at RequestQueue.flush (api.ts:" + index + ":22)",
    metadata: JSON.stringify({
      job: index,
      kind: "CLIENT",
      name: "POST /api/items",
      service: "Query Manager",
    }),
    shell: "git switch -c feature/issue-" + index + " && npm run test",
  };
};

// Include spellings and combinations independent of the built-in first-name
// list. Keep the two pools and template families disjoint.
const mixedFields = (locale: Example["locale"], seed: number, names: string[]) => {
  const fields = fieldsFor(locale, seed);
  let name = fields.name;
  if (seed % 3 === 0) name = names[Math.floor(seed / 3) % names.length]!;
  if (seed % 5 === 1) name = name.toUpperCase();
  if (seed % 5 === 2) name = name.toLowerCase();
  if (seed % 5 === 3) name = name.normalize("NFD");
  if (seed % 7 === 0) name = name.replaceAll(" ", "  ");
  return { ...fields, name };
};

export const additional = (templates: Templates, names: string[], base: number, rounds: number) => {
  const cases: Case[] = [];
  let seed = base;
  for (const locale of ["en", "pl", "de"] as const) {
    for (let i = 0; i < rounds; i++) {
      const index = seed;
      for (const [format, template] of Object.entries(templates(locale, index))) {
        const rendered = render(template, mixedFields(locale, seed++, names));
        cases.push({ id: ["extra", base, locale, i, format].join("/"), format, ...rendered });
      }
      // Avoid coupling a format to a particular casing or spacing variant.
      seed += 3;
    }
  }
  return cases;
};

export const extraDevelopment = () =>
  additional(
    logs,
    [
      "Élodie Tran",
      "Nari O’Connell",
      "Zahra al-Haddad",
      "Téo van Zon",
      "Ari Hernández",
      "Min-Jae Kwon",
      "Yaël Ben-Ami",
      "Işıl Demir",
      "Tshidi Nkosi",
      "Vân Phạm",
      "Łucja Kim",
      "Noor El Idrissi",
      "Íris da Luz",
      "Mélisande Wu",
      "Ayo Nwosu",
      "Bożena van Leeuwen",
      "Maja D’Łuka",
      "Søren Ngo",
      "Kavi Desai",
      "João Amaro",
      "Nadia Gómez",
      "Aïcha Diop",
      "Rūta Li",
      "Emre Öz",
    ],
    61000,
    24,
  );
