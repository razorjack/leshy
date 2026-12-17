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

export const validationCases = () => generate(validation, 50000, "validation");
