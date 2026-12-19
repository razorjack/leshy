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

const orderVocabulary = {
  explore: [
    ["Cache Listener", "Open List", "Rita Morris"],
    ["Job Controller", "Print View", "Ellen Kim"],
    ["Document Processor", "Show History", "Yuri Rose"],
    ["Media Adapter", "Copy Link", "Marek Vogel"],
    ["Log Handler", "Rename File", "Petra Hall"],
    ["Email Dispatcher", "Save Draft", "Alma Jensen"],
  ],
  confirm: [
    ["Event Worker", "Download Image", "Ines Ray"],
    ["Storage Agent", "Move Folder", "Ivan Bishop"],
    ["Index Loader", "Edit Document", "Sara Stone"],
    ["Search Monitor", "View Table", "Elsa Blum"],
    ["Queue Listener", "Reset Filter", "Maria West"],
    ["Build Scheduler", "Show Menu", "Lena Martin"],
  ],
} as const;

// Reordering fields must preserve the value of each key. The only
// inserted field is a numeric counter in the same record.
const orderLayouts = (split: Split) => {
  const [actor, action] = split === "explore" ? ["actor", "object"] : ["reviewer", "summary"];
  const role = [actor, "@"];
  const command = [action, "%"];
  const count = ["attempt", "5"];
  const rows = new Map<string, string>();
  for (const [direction, first, last] of [
    ["forward", role, command],
    ["reverse", command, role],
  ] as const) {
    for (const separated of [false, true]) {
      const pairs = separated ? [first, count, last] : [first, last, count];
      const layout = direction + (separated ? "-gap" : "-adjacent");
      const data = Object.fromEntries(
        pairs.map(([key, value]) => [key, value === "5" ? 5 : value]),
      );
      rows.set("json-" + layout, JSON.stringify(data, null, split === "explore" ? 0 : 2));
      const delimiter = split === "explore" ? "," : ";";
      rows.set(
        "table-" + layout,
        pairs.map(([key]) => key).join(delimiter) +
          "\n" +
          pairs.map(([, value]) => (value === "5" ? value : '"' + value + '"')).join(delimiter),
      );
    }
  }
  return rows;
};

export const serviceOrder = (split: Split) => {
  const rows: PrecisionCase[] = [];
  const templates = orderLayouts(split);
  for (const [index, [service, command, person]] of orderVocabulary[split].entries()) {
    for (const [format, template] of templates) {
      for (const [variant, pair] of variants(service, command, person).entries()) {
        rows.push(render([split, index, format, variant].join("/"), format, template, pair));
      }
    }
  }
  return rows;
};

// Cross three factors independently. The older confirmation set supplies
// the familiar levels. "Other" levels deliberately miss the old matcher.
const otherLabels = [
  ["Fraud Detector", "Retry Payment"],
  ["Kafka Consumer", "Sign Out"],
  ["Token Refresher", "Rotate Keys"],
  ["Invoice Renderer", "Issue Refund"],
  ["Usage Meter", "Pause Subscription"],
  ["Certificate Authority", "Revoke Certificate"],
  ["Webhook Receiver", "Replay Delivery"],
  ["Spam Classifier", "Block Sender"],
  ["Reminder Bot", "Snooze Reminder"],
  ["Payroll Bridge", "Approve Timesheet"],
] as const;

const otherPatterns = {
  event: 'level=info service="@" event="%" done=false',
  change: '{"old":"%","new":"@"}',
  tuple: 'publish(["@", "%", 348])',
  table: 'seq;component;operation\r\n75;"@";"%"',
  assignment: "Case 386 sent to @ (%) for approval.",
  call: 'analytics.track("%", "@")',
};

const axes = ["familiar", "other"] as const;
type Axis = (typeof axes)[number];

export const serviceCross = (subject: Axis, operation: Axis, syntax: Axis) => {
  const rows: PrecisionCase[] = [];
  const templates = syntax === "familiar" ? layouts.confirm : otherPatterns;
  for (const [index, [service, command, person]] of vocabulary.confirm.entries()) {
    const [otherService, otherCommand] = otherLabels[index]!;
    const actors = styles(subject === "familiar" ? service : otherService);
    const actions = styles(operation === "familiar" ? command : otherCommand);
    for (const [style, actor] of actors.entries()) {
      const pairs = variants(actor, actions[style]!, styles(person)[style]!);
      for (const [format, template] of Object.entries(templates)) {
        if (format === "parties") continue;
        for (const [variant, pair] of pairs.entries()) {
          const id = [subject, operation, syntax, index, style, format, variant].join("/");
          rows.push(render(id, format, template, pair));
        }
      }
    }
  }
  return rows;
};

export const serviceCells = axes.flatMap((actor) =>
  axes.flatMap((action) =>
    axes.map((layout) => ({
      name: [actor, action, layout].join("-"),
      rows: () => serviceCross(actor, action, layout),
    })),
  ),
);
