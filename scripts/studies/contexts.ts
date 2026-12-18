import type { Case } from "../climb/data.ts";

// Deliberately constructed examples. Do not select or exclude names based
// on detector output, model vocabulary or the Faker name lookup.
const names = [
  "Tavi Brezanu",
  "Sahra Öztürk",
  "Yuki Mori",
  "Lê Bình",
  "Kofi Nyeko",
  "Mina el Masri",
  "Rin Takai",
  "João da Luz",
  "Roa García",
  "Pavel Orlov",
  "Vân Đỗ",
  "Nadia Kovač",
  "Maja Šarić",
  "Nils von Aue",
  "Saanvi Khatri",
  "Rūta Džiugaitė",
  "Inez Al-Sayeed",
  "Saoirse O’Daly",
  "Uğur Işık",
  "Jin-Ho Park",
  "Maël Le Guen",
  "Yasmin Qureshi",
  "Anjali Bose",
  "Minh Phan",
  "Άννα Σάββα",
  "Аліна Дорош",
  "אור לביא",
  "سلمى بدر",
  "山田 花子",
  "김 하늘",
  "रवि वर्मा",
  "Māra Kalniņa",
  "Will Frost",
  "May Rose",
  "Grace Walker",
  "Summer Field",
  "Jules Branch",
  "April Wood",
  "Mark Lee",
  "Li Yan",
];
const labels = [
  "Release Manager",
  "Support Desk",
  "Service Account",
  "Build Agent",
  "Job Queue",
  "Release Automation",
  "System Administrator",
  "External User",
  "Unassigned",
  "No Reviewer",
  "On Call",
  "Not Available",
  "Continuous Integration",
  "Automated Review",
  "All Contributors",
  "Customer Success",
  "Site Reliability",
  "Operations Team",
  "Help Center",
  "Technical Support",
  "Sales Department",
  "Incident Response",
  "Cache Server",
  "Background Worker",
  "Local Process",
  "Migration Bot",
  "Service Unavailable",
  "Access Denied",
  "Network Failure",
  "Job Status",
  "Request Timeout",
  "Feature Flag",
];
const layouts = {
  review: 'reviewer="@@" approved=true',
  table: "date;author;edits\r\n2026-03-19;@@;3",
  routing: "assignee: @@\npriority: normal",
  actor: "X-Actor: @@\r\nX-Result: 1",
  chat: "@@: Need a copy?\r\nSupport: Yes, thanks.",
  angle: "[11:03] <@@> please wait\n<operator> ready",
  link: "Please see [@@](mailto:desk@fiction.test)",
  mailbox: 'From: "@@" <desk@fiction.test>',
  handoff: "Case transferred to @@.",
  call: 'audit.register(20, "@@", "ok")',
  failure: 'DispatchFailed("@@", "offline")\n    at sync.send (/src/index.ts:6:2)',
  free: "task: check with @@ tomorrow",
};
const forms = (name: string) => [
  ...new Set([name, name.toLowerCase(), name.toUpperCase(), name.normalize("NFD")]),
];

export const contextProbes = (): Case[] => {
  const examples: Case[] = [];
  for (const [format, template] of Object.entries(layouts)) {
    const start = template.indexOf("@@");
    for (const [kind, values] of [
      ["person", names],
      ["technical", labels],
    ] as const) {
      for (const value of values.flatMap(forms)) {
        const id = ["context", kind, format, examples.length].join("/");
        const input = template.replace("@@", value);
        const gold =
          kind === "person" ? [{ type: "person", start, end: start + value.length }] : [];
        const email = "desk@fiction.test";
        const mailbox = input.indexOf(email);
        if (mailbox >= 0) gold.push({ type: "email", start: mailbox, end: mailbox + email.length });
        examples.push({ id, input, format, gold });
      }
    }
  }
  return examples;
};
