import { additional } from "./extended.ts";
import { generate, phrases, type Templates } from "./data.ts";

const validation: Templates = (locale, i) => ({
  quoted: '{"history":["' + phrases[locale][1] + ' {name}","{org}"],"revision":' + i + "}",
  dialog: "{name}: HTTP 409?\nSupport: Retry with revision " + i,
  mail: "From: {name} <{email}>\nSubject: " + phrases[locale][1] + " {name}",
  yaml: "consignee:\n  company: {org}\n  destination: {address}",
  exception:
    "DeliveryFailure[" + i + "] " + phrases[locale][1] + " {name} @ {org}\n  in /app/orders.rb:43",
  clean: '{"component":"Account Settings","mode":"read only","attempt":' + i + "}",
  trace: "Cache Miss: upgrading connection\nX-Request-Count: " + i,
});

const additionalValidation: Templates = (locale, index) => ({
  billing: "invoice=" + index + ' bill_to="{name}" destination="{address}"',
  alert: "Warning #" + index + " [" + phrases[locale][1] + " {name}] ({org})",
  diff: "- owner: missing\n+ owner: {name}\n+ mailbox: {email}",
  export: 'Company;Recipient;Order\n"{org}";"{name}";' + index,
  document: JSON.stringify({ version: index, note: "{name} <{email}>", partner: "{org}" }),
  forwarded: 'Cc: "{name}" <{email}>\nReply-To: {email}',
  traceEvent: "INFO [" + index + "] operator={name} :: office={org}",
  profile: '<customer displayName="{name}"><company>{org}</company></customer>',
  status: "Job #" + index + " | Release Candidate | Test Report | success",
  control: "HTTP/2 200 OK\r\nContent-Length: " + index + "\r\nCache-Control: no-cache",
});

export const validationCases = () => [
  ...generate(validation, 50000, "validation"),
  ...additional(
    additionalValidation,
    [
      "Sana Yeung",
      "Arda Kaya",
      "Kaori Núñez",
      "Yasmin Ben Said",
      "Róisín Liu",
      "Björn Adeyemi",
      "Aylin Yıldız",
      "Ngọc Lê",
      "Ola de Vries",
      "Zoë Ndiaye",
      "Esmé Petrescu",
      "Venla Åberg",
      "Samir Haddou",
      "Joon Park",
      "Zofia O’Shea",
      "Léon Bakri",
      "Sunita Rao",
      "Ewa Kazemi",
      "Dara Okafor",
      "Agnès Moreau",
    ],
    71000,
    24,
  ),
];
