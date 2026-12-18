import type { Case } from "../climb/data.ts";

// Constructed independently of the name lookup and model predictions.
// Keep these literals and layouts fixed across the two engines.
const examples = [
  ["Rima Nassar", "Irisbend AG", "Deploy Watcher", "Batch Completion"],
  ["Théo Bailly", "Tilleul SAS", "Status Notifier", "Key Rotation"],
  ["Yara Badr", "Greenhollow Inc.", "Inbox Listener", "Open Projects"],
  ["Kim Yu-Jin", "Marble Loom", "System Operator", "Remote Desktop"],
  ["Noé da Mata", "Nuvem Alta Lda.", "Bridge Adapter", "Elapsed Time"],
  ["Carlotta De Luca", "Nuovo Ramo Srl", "Night Shift", "Serial Number"],
  ["Priya Sundar", "Meridian Circuit", "Alert Dispatcher", "Session Storage"],
  ["Mārtiņš Bērziņš", "Linu Kalns", "Change Monitor", "Allowed Origins"],
  ["Mirek Gajda", "Lampa Sp. z o.o.", "Queue Consumer", "Slow Requests"],
  ["Adaeze Okoro", "Halite West Ltd.", "Maintenance Crew", "Archive Location"],
  ["Janis Vogt", "Nordfarn GmbH", "Unknown Caller", "Protocol Version"],
  ["Vinh Đoàn", "Willow Bridge", "Release Captain", "Redirection Rules"],
  ["Anne-Marie Pelletier", "Aube Services", "Archive Worker", "Preferred Language"],
  ["Reem Al Harbi", "Golden Dune", "Local Admin", "Sign In"],
  ["Tomáš Pokorný", "Porcelán s.r.o.", "Backup Operator", "Lock Screen"],
  ["Müge Çetin", "Turkuaz Ticaret", "Cloud Connector", "Pause Download"],
  ["Lara de la Peña", "Amapola S.A.", "Event Publisher", "Audio Output"],
  ["Mahdi Rahimi", "Tarnish PLC", "First Responder", "Current Value"],
  ["Νίκη Πέτρου", "Pelagos Systems", "Ticket Bot", "Transfer Rate"],
  ["Tenzin Wangmo", "Northlake & Co.", "Case Router", "Search Results"],
  ["Inga Þórsdóttir", "Brú Labs", "Import Service", "Tab Order"],
  ["Wiktoria Czarnecka", "Jarząb S.A.", "Office Staff", "Worker Count"],
  ["Pauline van den Berg", "Veldoorn B.V.", "Review Board", "Address Bar"],
  ["Olek Rybak", "Chmura i Wspólnicy", "Data Loader", "Timeout Value"],
  ["Ariane Bâ", "Soleil SARL", "Catalog Manager", "Command Palette"],
  ["Erik Söder", "Björk Verkstad AB", "Directory Sync", "Open Archive"],
  ["Gwen O'Neill", "Briar & Birch", "Content Editor", "Primary Key"],
  ["Mikaël Le Roux", "Pollen Bleu", "Ops Channel", "Previous State"],
  ["Boris Vuković", "Dunav Metal", "System Process", "Active Connections"],
  ["Fiona D’Souza", "Moonstone LLP", "Manual Override", "Clean Install"],
  ["Софія Бойко", "Липа Груп", "Approval Team", "Audit History"],
  ["Flor Martí", "Selva Azul S.L.", "Scheduler Daemon", "Access Policy"],
  ["Maximilian Weiß", "Grünblatt KG", "Reporting Engine", "Color Scheme"],
  ["Dale Hunter", "Rivermist Partners", "Publish Hook", "Main Menu"],
  ["Mina Kobayashi", "Cobalt East", "Data Steward", "Device List"],
  ["Zeynep Şahin", "Serin Yazılım", "Webhook Relay", "Package Registry"],
  ["Lucía Ibarra", "Menta y Sol", "Build Monitor", "Retry Interval"],
  ["Tessa Green", "Olive Yard", "Quality Assurance", "Restore Defaults"],
  ["Júlia Soares", "Arco Norte Ltda.", "File Scanner", "Exit Code"],
  ["Ioan Popa", "Stejar SRL", "Shift Supervisor", "Heap Size"],
  ["Marc-André Roy", "Cardinal, Cove and Pine", "Guest User", "Request Method"],
  ["Chloë Nash", "Larch and Daughters", "Routing Daemon", "Storage Class"],
  ["Anil Desai", "Pinecrest Group", "Incident Lead", "Password Reset"],
  ["Lee Han", "Opal - Spruce", "Cluster Agent", "Scale Factor"],
  ["Stella Bruni", "Stella Rossa S.p.A.", "Operations Center", "Page Size"],
  ["Heather Banks", "Kite, Ash & Wren", "Metrics Collector", "Manual Entry"],
  ["Mara von Stein", "Lichtpfad GmbH & Co. KG", "Mobile Client", "List View"],
  ["Zofia Pawlak", "Jutrzenka SKA", "Run Coordinator", "Welcome Message"],
] as const;

const layouts = {
  review: '{"action":"comment","reviewer":"$P","subject":"$O","attempt":4}',
  dispatch: 'queue=high assignee="$P" target="$O" done=false',
  log: "NOTICE recorded by $P | context: $O | rc=0",
  table: 'record,author,topic,archived\r\n34,"$P","$O",0',
  message: "[07:42:18] $P: Can you verify $O?\n[07:43:01] Admin: Checking.",
  thread: "> $P wrote:\n> Please look up $O before sending.",
  forward: "Subject: $O\r\nSender: $P\r\nPriority: normal\r\n",
  ticket: "⏳ Request routed to $P ($O) for approval.",
  german: "Vorgang: $O\nBearbeitet von $P\nErgebnis: offen",
  polish: "Temat: $O\nZgłoszenie przyjmuje $P\nStatus: nowe",
  directory: "dn: cn=$P,ou=Staff,dc=example,dc=test\ndescription: $O",
  activity: "💬 $P updated «$O» at 17:20 UTC",
  nested: JSON.stringify({ event: JSON.stringify({ actor: "$P", item: "$O" }) }),
  error: 'RouteConflict: cannot join\n    at routing.merge("$O", "$P")',
  diff: '- display: "$O"\n+ display: "$P"\n  pinned: false',
  tuple: 'match[4] = ("$P", 17, "$O")',
};

const variants = (value: string) => [
  value,
  value.toLowerCase(),
  value.normalize("NFD").replaceAll(" ", "  "),
];

export interface TransferCase extends Case {
  controls: { start: number; end: number }[];
}

const makeCase = (
  template: string,
  id: string,
  slots: Record<string, { type: string; value: string }>,
) => {
  const row: TransferCase = { input: "", id, format: id.split("/")[1]!, gold: [], controls: [] };
  let end = 0;
  for (const match of template.matchAll(/\$[PO]/g)) {
    const { type, value } = slots[match[0]]!;
    row.input += template.slice(end, match.index);
    const start = row.input.length;
    row.input += value;
    const span = { start, end: row.input.length };
    if (type) row.gold.push({ ...span, type });
    else row.controls.push(span);
    end = match.index + 2;
  }
  row.input += template.slice(end);
  return row;
};

export const transferCases = () => {
  const rows: TransferCase[] = [];
  for (const [layout, [format, template]] of Object.entries(layouts).entries()) {
    for (const [index, [person, , agent]] of examples.entries()) {
      // Rotate the companion so the same pair does not recur in each layout.
      const [, company, , topic] = examples[(index + 7 * layout) % examples.length]!;
      for (let style = 0; style < 3; style++) {
        for (const human of [true, false]) {
          for (const business of [true, false]) {
            const id = ["transfer", format, index, style, +human, +business].join("/");
            rows.push(
              makeCase(template, id, {
                $P: {
                  type: human ? "person" : "",
                  value: variants(human ? person : agent)[style]!,
                },
                $O: {
                  type: business ? "org" : "",
                  value: variants(business ? company : topic)[style]!,
                },
              }),
            );
          }
        }
      }
    }
  }
  return rows;
};

export const eventCounts = (before: string[], after: string[], exclude: Set<string>) => {
  const valid = (value: string) => !exclude.has(value);
  const a = new Set(before.filter(valid));
  const b = new Set(after.filter(valid));
  return {
    before: a.size,
    after: b.size,
    added: [...b].filter((value) => !a.has(value)).length,
    removed: [...a].filter((value) => !b.has(value)).length,
  };
};
