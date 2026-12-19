import type { PrecisionCase } from "./precision.ts";

const layouts = {
  explore: {
    actor: 'actor="$" action=send',
    review: "reviewer: $",
    assignment: "Case assigned to $.",
    chat: "[09:12] $: Retry scheduled",
    mail: "From: $\nSubject: Job update",
    metadata: '{"owner":"$","state":"ok"}',
    approval: "Request approved by $",
    csv: 'id,assignee,active\n84,"$",true',
    xml: "<reviewer>$</reviewer>",
    trace: 'Entry(author: "$", retry: false)',
    forward: "Ticket forwarded to $",
    embedded: JSON.stringify({ event: 'actor="$" task=18' }),
  },
  confirm: {
    actor: "actor='$' status=done",
    review: "assignee: $",
    assignment: "Task reassigned to $",
    chat: "11:27:04 $: Queued",
    mail: "Subject: Status\r\nSender: $",
    metadata: '{"task":{"author":"$","id":13}}',
    approval: "Item reviewed by $; accepted",
    csv: "owner;count;ok\r\n$;3;yes",
    xml: '<event owner="$" />',
    trace: "Log(owner='$', count=2)",
    forward: "Request transferred to $",
    embedded: JSON.stringify({ message: 'seq=29 reviewer="$"' }),
  },
};

const phrases = {
  explore: {
    prefixes: ["Archive", "Cache", "Cloud", "Email", "File", "Mail", "Payment", "Sync"],
    suffixes: ["Agent", "Runner", "Watcher", "Worker"],
    person: "Ayla",
    company: "Silver Birch",
  },
  confirm: {
    prefixes: ["Backup", "Data", "Event", "Import", "Media", "Network", "Queue", "Web"],
    suffixes: ["Handler", "Manager", "Server", "Walker"],
    person: "Niko",
    company: "Stone Willow",
  },
};

type Split = keyof typeof layouts;

// A synthetic contractor can act under its trading name. Matching only
// the surname of another participant does not make the service a person.
const contexts = (split: Split, phrase: string) => {
  const { person, company } = phrases[split];
  const [first, last] = phrase.split(" ");
  return [
    { key: "status", value: "waiting", kind: "alone" },
    { key: "company", value: company, kind: "other" },
    { key: "full_name", value: person + " " + last, kind: "surname" },
    { key: "company", value: first + " Grove", kind: "prefix" },
    { key: "company", value: phrase, kind: "identical" },
    { key: "company", value: phrase + " Ltd", kind: "short" },
  ];
};

const assemble = (split: Split, label: string, layout: string, style: number) => {
  const display = [label, label.toLowerCase(), label.replace(" ", "  ")][style]!;
  const entry = layout.replace("$", display);
  const gap = split === "explore" ? "\n" : "\r\n";
  const rows: PrecisionCase[] = [];
  for (const { key, value, kind } of contexts(split, label)) {
    const evidence =
      split === "explore" ? JSON.stringify({ [key]: value }) : key + "='" + value + "'";
    for (const first of [true, false]) {
      const prefix = first ? evidence + gap : "";
      const input = first ? prefix + entry : entry + gap + evidence;
      const start = prefix.length + layout.indexOf("$");
      const role = { start, end: start + display.length };
      const offset = (first ? 0 : entry.length + gap.length) + evidence.indexOf(value);
      const gold: PrecisionCase["gold"] = [];
      const controls: PrecisionCase["controls"] = [];
      if (kind === "identical" || kind === "short") gold.push({ ...role, type: "org" });
      else controls.push(role);
      if (kind !== "alone") {
        const type = key === "company" ? "org" : "person";
        gold.push({ start: offset, end: offset + value.length, type });
      }
      gold.sort((left, right) => left.start - right.start);
      const id = [kind, first ? "before" : "after"].join("/");
      rows.push({ id, format: kind, input, gold, controls });
    }
  }
  return rows;
};

export const echoCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  const { prefixes, suffixes } = phrases[split];
  for (const [layout, template] of Object.entries(layouts[split])) {
    for (const prefix of prefixes) {
      for (const suffix of suffixes) {
        for (const style of [0, 1, 2]) {
          const label = prefix + " " + suffix;
          for (const row of assemble(split, label, template, style)) {
            const id = [split, layout, prefix, suffix, style, row.id].join("/");
            rows.push({ ...row, id });
          }
        }
      }
    }
  }
  return rows;
};
