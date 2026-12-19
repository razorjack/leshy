import type { PrecisionCase } from "./precision.ts";

const subjects = {
  explore: [
    "System Service",
    "System Server",
    "System Client",
    "System Admin",
    "System User",
    "Client Admin",
    "Service Server",
    "Service User",
    "Service Client",
    "Default Client",
    "Default Server",
    "Default User",
    "Cache Worker",
    "Account Manager",
    "Traffic Monitor",
    "Build Pipeline",
    "Storage Agent",
    "Release Candidate",
    "Login Service",
    "Cloud Connector",
    "Local User",
    "Test Client",
    "Test Administrator",
    "Test System",
  ],
  confirm: [
    "Test Server",
    "Test User",
    "Test Admin",
    "Service Admin",
    "Service System",
    "Default System",
    "System Administrator",
    "Admin User",
    "User Service",
    "Client Service",
    "Server Admin",
    "System Manager",
    "Request Broker",
    "Cache Server",
    "Email Dispatcher",
    "Session Client",
    "Billing Support",
    "Support Agent",
    "Remote System",
    "Service Registry",
    "Client Support",
    "Deployment Server",
    "Network Listener",
    "Web Connector",
  ],
};

const frames = {
  explore: [
    'actor="@"; id=92',
    "From: @\nTo: all",
    "<author>@</author>",
    "Issue assigned to @.",
    "15:31 @: Retry.",
    "Reviewer: @",
    '["task",{"assignee":"@"}]',
    "event approved by @",
  ],
  confirm: [
    "owner: @\r\nid: 62",
    "Subject: Receipt\r\nFrom: @",
    '<task actor="@"/>',
    "Ticket routed to @.",
    "[01:52] @: Done",
    'Record(requester="@", count=1)',
    "id|author|ok\n19|@|true",
    "Action submitted by @; id=12",
  ],
};

type Split = keyof typeof frames;
const evidence = (split: Split, label: string) => {
  const [first, second] = label.split(" ");
  const company = split === "explore" ? "company" : "organization";
  return [
    ["status", "pending", "clean"],
    [company, first + " Meadow", "partial"],
    ["full_name", (split === "explore" ? "Kim " : "Mina ") + second, "surname"],
    [company, label, "exact"],
    [company, label + (split === "explore" ? " LLC" : " GmbH"), "legal"],
    [company, label.toUpperCase() + (split === "explore" ? " Inc." : " Ltd"), "upper"],
  ] as const;
};

const render = (split: Split, index: number, layout: number, style: number) => {
  const name = subjects[split][index]!;
  const label = [name, name.toLowerCase(), name.toUpperCase(), name.replace(" ", "  ")][style]!;
  const template = frames[split][layout]!;
  const body = template.replace("@", label);
  const rows: PrecisionCase[] = [];
  for (const [key, value, format] of evidence(split, name)) {
    const field = split === "explore" ? key + '="' + value + '"' : JSON.stringify({ [key]: value });
    const gap = split === "explore" ? "\n" : "\r\n\r\n";
    for (const before of [true, false]) {
      const input = before ? field + gap + body : body + gap + field;
      const start = (before ? field.length + gap.length : 0) + template.indexOf("@");
      const marked = { start, end: start + label.length };
      const controls = [];
      const gold: PrecisionCase["gold"] = [];
      if (["exact", "legal", "upper"].includes(format)) gold.push({ ...marked, type: "org" });
      else controls.push(marked);
      if (format !== "clean") {
        const offset = (before ? 0 : body.length + gap.length) + field.indexOf(value);
        gold.push({
          start: offset,
          end: offset + value.length,
          type: format === "surname" ? "person" : "org",
        });
      }
      gold.sort((a, b) => a.start - b.start);
      const id = [split, index, layout, style, format, Number(before)].join("/");
      rows.push({ id, format, input, gold, controls });
    }
  }
  return rows;
};

export const counterpartCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const index of subjects[split].keys())
    for (const layout of frames[split].keys())
      for (let style = 0; style < 4; style++) rows.push(...render(split, index, layout, style));
  return rows;
};
