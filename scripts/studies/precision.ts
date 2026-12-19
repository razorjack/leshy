import type { Case } from "../climb/data.ts";

type Split = "explore" | "confirm";

const explore = {
  roles: 'seq=# reviewer="$A" category="$B" retry=false',
  actor: '{"id":#,"actor":"$A","object":"$B","status":"ok"}',
  csv: 'id,owner,summary\r\n#,"$A","$B"',
  audit: "task # processed by $A | action: $B",
  request: "Task # assigned to $A ($B).",
  mail: "Re: # $B\r\nFrom: $A\r\nPriority: high",
  chat: "[09:19] $A: Please check $B (#).",
  frame: 'RecordError #\n  at pending.store("$B", "$A")',
  edit: '#\n- value: "$B"\n+ value: "$A"',
  quoted: JSON.stringify({ line: 'author="$A" caption="$B" count=#' }),
  message: "# > $A wrote:\n> Can you check $B?",
  tuple: 'push(["$A", "$B", #])',
};

const confirm = {
  state: '{"approver":"$A","note":"$B","ref":"T-#"}',
  warning: '[#] WARN assignee="$A"; title="$B"; state=queued',
  table: "request;author;description\n#;$A;$B",
  activity: "change(#) updated by $A, reason: $B",
  dispatch: "Case # forwarded to $A for review.\nTopic: $B",
  envelope: "Sender: $A\nSubject: $B\nReferences: <#>",
  discussion: "18:21:04 $A: $B (item #)\n18:22:05 Admin: Got it.",
  throwable: 'DeliveryFailure("$A", #, "$B")\r\n    at send (index.js:3:8)',
  history: '{"previous":"$B","next":"$A","revision":#}',
  serialized: JSON.stringify({ trace: JSON.stringify({ owner: "$A", label: "$B", ref: "#" }) }),
  reply: "> $A wrote:\n> Re #, please review «$B».",
  transition: "change # | $B → $A",
};

const roles = {
  explore:
    "Cache Network Build Service Email Data Session Job File Search Event Backup Access Cloud Pipeline Queue Task Audit",
  confirm:
    "Token Media Payment Package Batch Index Device Report Workflow Storage Alert Message Request Backup File Queue Audit Data",
};
const jobs =
  "Agent Listener Runner Controller Daemon Processor Watcher Manager Worker Loader Monitor Handler";
const actions = {
  explore:
    "Save Open Edit Export Import Delete Add Remove Create Reset Select Show View Copy Load Update Reload Close",
  confirm:
    "Hide Restore Clear Refresh Change Duplicate Download Upload Move Find Print Preview Save Edit Create Delete Select Open",
};
const objects =
  "File Report Profile Project Folder Document Template Page Settings Filter List Table";

// Include names that resemble English words and surnames that are occupations.
// The other names use a separate vocabulary from the app's Faker lookup.
const given = {
  explore:
    "May Grace Will April Robin Joy Hope Mark Chase Rose Jan 夏美 Éloi Nyima Ján Femi Amina Кирилл",
  confirm:
    "Bill Summer June Autumn Dawn Faith Jean Mason Lee Drew Grant 優花 Zoë Saïd Ioana Kwame Noor Анна",
};
const family = {
  explore: "Branch Wood Page Hunter Field Walker Turner Read Carter Cook Banks North",
  confirm: "Smith Dean Bell Rose Baker West Young King Day Park Brown Stone",
};
const stem = {
  explore:
    "Kestrel Meadow Ember Alder Clay Birch Orchard Granite Copper Golden Elm Reef Aspen Cove Kite Finch Otter Pine",
  confirm:
    "Sorrel Lotus Ivy Spruce Cinder Onyx Sparrow Laurel Atlas Ash Fox Linden Heron Quartz Oak Sapphire Pinecone Wren",
};
const suffix =
  "Office Holdings Partners Group Works Systems South House Studio Collective Labs Services";

const products = (first: string, last: string) =>
  first.split(" ").flatMap((a) => last.split(" ").map((b) => a + " " + b));

const forms = (text: string) => [
  text,
  text.toLowerCase(),
  text.toUpperCase(),
  text.normalize("NFD").replaceAll(" ", "  "),
];

export interface PrecisionCase extends Case {
  controls: { start: number; end: number }[];
}

interface Slot {
  text: string;
  type: "person" | "org" | "control";
}

const render = (layout: string, id: string, template: string, slots: Slot[]) => {
  const row: PrecisionCase = { id, format: layout, input: "", gold: [], controls: [] };
  for (const token of template.split(/(\$[AB])/)) {
    if (token !== "$A" && token !== "$B") {
      row.input += token;
      continue;
    }
    const { text, type } = slots[token === "$A" ? 0 : 1]!;
    const start = row.input.length;
    row.input += text;
    const end = row.input.length;
    if (type === "control") row.controls.push({ start, end });
    else row.gold.push({ type, start, end });
  }
  return row;
};

const combinations = (person: string, company: string, service: string, action: string) => {
  const actor: Slot = { text: person, type: "person" };
  const firm: Slot = { text: company, type: "org" };
  const role: Slot = { text: service, type: "control" };
  const caption: Slot = { text: action, type: "control" };
  // Technical phrases can be part of a registered business name.
  const legal: Slot = { text: service + " GmbH", type: "org" };
  return [
    [actor, firm],
    [actor, caption],
    [role, firm],
    [role, caption],
    [legal, caption],
  ];
};

export const precisionCases = (split: Split): PrecisionCase[] => {
  const layouts = split === "explore" ? explore : confirm;
  const people = products(given[split], family[split]);
  const companies = products(stem[split], suffix);
  const services = products(roles[split], jobs);
  const commands = products(actions[split], objects);
  const rows: PrecisionCase[] = [];
  for (const [layout, [format, template]] of Object.entries(layouts).entries()) {
    for (const [index, person] of people.entries()) {
      const company = companies[(index * 17 + layout) % companies.length]!;
      const service = services[(index * 7 + layout) % services.length]!;
      const action = commands[(index * 13 + layout) % commands.length]!;
      for (let style = 0; style < 4; style++) {
        const serial = 30000 + index * 4 + style;
        for (const [variant, pair] of combinations(person, company, service, action).entries()) {
          const id = [split, format, index, style, variant].join("/");
          const slots = pair.map(({ text, type }) => ({ text: forms(text)[style]!, type }));
          rows.push(render(format, id, template.replace("#", String(serial)), slots));
        }
      }
    }
  }
  return rows;
};
