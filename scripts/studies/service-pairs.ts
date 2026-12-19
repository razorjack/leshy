import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: [
    ["Cache Worker", "Open Table", "Ada Hunter"],
    ["Mail Listener", "Save Profile", "Rose West"],
    ["Queue Processor", "Export Report", "Émile Wood"],
    ["Job Watcher", "Show Settings", "Nadia Cook"],
    ["Search Agent", "Remove Filter", "Grace Walker"],
    ["Audit Logger", "View History", "Yara Stone"],
    ["Event Router", "Reload List", "Joy Park"],
    ["Sync Adapter", "Edit Template", "Iris Cole"],
    ["Build Runner", "Close Window", "Asha King"],
    ["Notification Handler", "Delete Message", "Luca Green"],
  ],
  confirm: [
    ["Storage Monitor", "Restore Settings", "Lina Fox"],
    ["Packet Handler", "Download File", "Milo Dean"],
    ["Task Runner", "Clear History", "Ewa Shah"],
    ["Log Collector", "Print Document", "Vera Reed"],
    ["Backup Scheduler", "Copy Folder", "Alex White"],
    ["Index Worker", "Rename Project", "Felix Hart"],
    ["Upload Manager", "Select Image", "June Lane"],
    ["Database Listener", "Refresh Page", "Oscar Carter"],
    ["Cloud Connector", "Move Item", "Jonas Frost"],
    ["Billing Agent", "Create Account", "Dara Price"],
  ],
} as const;

const layouts = {
  explore: {
    event: '{"actor":"@","object":"%","attempt":3}',
    change: '- value: "%"\n+ value: "@"',
    tuple: 'dispatch(["@", "%", 731])',
    table: 'id,owner,summary\n54,"@","%"',
    assignment: "Ticket 123 assigned to @ (%).",
    call: 'at client.notify("%", "@")',
    parties: 'company="@" vendor="%"',
  },
  confirm: {
    event: 'level=info assignee="@" title="%" done=false',
    change: '{"before":"%","after":"@"}',
    tuple: 'notify(["@", "%", 348])',
    table: 'seq;author;description\r\n75;"@";"%"',
    assignment: "Case 386 forwarded to @ (%) for approval.",
    call: 'sendAction("%", "@")',
    parties: '{"customer":"@","supplier":"%"}',
  },
};

type Split = keyof typeof vocabulary;

const styles = (text: string) => [text, text.toUpperCase(), text.replaceAll(" ", "  ")];

const variants = (service: string, command: string, person: string) => [
  { actor: service, action: command },
  { actor: person, action: command, person: true },
  { actor: service + " GmbH", action: command, business: true },
  { actor: service, action: command + " LLC", client: true },
  { actor: service, action: command, declaration: service },
  { actor: service, action: command, declaration: command },
  { actor: service, action: command, declaration: person },
];

type Variant = ReturnType<typeof variants>[number];

const render = (id: string, format: string, template: string, entry: Variant): PrecisionCase => {
  const { actor, action, declaration } = entry;
  let input = template.replace("@", actor).replace("%", action);
  const gold: PrecisionCase["gold"] = [];
  const controls = [];
  for (const value of [actor, action]) {
    const start = input.indexOf(value);
    const range = { start, end: start + value.length };
    const business = value === actor ? entry.business : entry.client;
    if (value === actor && entry.person) gold.push({ ...range, type: "person" });
    else if (format === "parties" || business || value === declaration)
      gold.push({ ...range, type: "org" });
    else controls.push(range);
  }
  if (declaration) {
    const alias = declaration === actor || declaration === action;
    const value = alias ? declaration.toLowerCase() + " Ltd" : declaration;
    input += alias ? '\ncompany="' : '\nfull_name="';
    gold.push({
      start: input.length,
      end: input.length + value.length,
      type: alias ? "org" : "person",
    });
    input += value + '"';
  }
  gold.sort((left, right) => left.start - right.start);
  return { id, format, input, gold, controls };
};

export const servicePairs = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [index, [service, command, person]] of vocabulary[split].entries()) {
    for (const [style, actor] of styles(service).entries()) {
      const pairs = variants(actor, styles(command)[style]!, styles(person)[style]!);
      for (const [format, template] of Object.entries(layouts[split])) {
        for (const [variant, pair] of pairs.entries()) {
          const id = [split, index, style, format, variant].join("/");
          rows.push(render(id, format, template, pair));
        }
      }
    }
  }
  return rows;
};
