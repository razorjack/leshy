/// <reference types="node" />
import { inspect } from "node:util";
import type { Case } from "../climb/data.ts";

// The third slot is an organization in incidents and a component in controls.
const parties = [
  ["Oona Havel", "Silas Keene", "Lantern Finch Ltd"],
  ["Agnieszka Skiba", "Szymon Kot", "Żagiel Północy"],
  ["Cem Kılıç", "İpek Çetin", "Kuzey Yazılım AŞ"],
  ["Pénélope Marot", "Loïc Rivière", "Maison de Verre"],
  ["Zeynep Aydın", "Tobias Kühn", "Blauregen GmbH"],
  ["Дарина Левченко", "Іван Мельник", "Кленова Хвиля"],
  ["陳 芷晴", "周 建明", "青石工房"],
  ["Mateo del Prado", "Alba Ibáñez", "Papel Naranja SL"],
  ["Khadija El Amri", "Omar Bensaïd", "Atelier Cobalt"],
  ["Tadhg O’Rourke", "Niamh Byrne", "Birch & Lark"],
  ["박 민서", "김 지후", "달빛 공방"],
  ["Ilze Lapiņa", "Artūrs Liepa", "Baltic Glow SIA"],
  ["Mila Spruce", "Ivy Crane", "Stone Feather"],
  ["Mina Sato", "Aya Watanabe", "Umineko Works KK"],
  ["Σοφία Ράλλη", "Πέτρος Νάκος", "Πράσινη Γραμμή"],
  ["Beatriz Leão", "Rui Figueira", "Vento Claro Lda"],
] as const;

const controls = [
  ["Rotate View", "Copy Path", "Bitmap Atlas"],
  ["Clear History", "Resume Sync", "Session Drawer"],
  ["Start Timer", "Detach Tab", "Tab Strip"],
  ["Cancel Export", "Preview Rows", "Workbook Tools"],
  ["Discard Draft", "Show Changes", "Review Mode"],
  ["Change Locale", "Hide Toolbar", "View Options"],
  ["Create Shortcut", "Open Folder", "File Picker"],
  ["Expand All", "Sort Descending", "Tree Panel"],
  ["Retry Upload", "Remove Job", "Transfer Monitor"],
  ["Highlight Line", "Clear Selection", "Code Editor"],
  ["Reset Zoom", "Export Image", "Canvas Tools"],
  ["Filter Results", "Compare Runs", "Test Explorer"],
  ["Flush Cache", "Rebuild Index", "Search Worker"],
  ["Pin Message", "Remove Reaction", "Thread Actions"],
  ["Download Patch", "Revert Commit", "Source Control"],
  ["Collapse Sidebar", "Switch Theme", "Layout Menu"],
] as const;

const layouts = [
  [
    "authorization",
    "permission denied: acting as {0} on behalf of {1} in {2}",
    "permission denied: action {0} requires {1} in {2}",
  ],
  [
    "exception",
    "Cannot issue badge for {0} ({2})\n    at badge.mjs:58:9",
    "Cannot register command {0} ({2})\n    at menu.mjs:58:9",
  ],
  [
    "orm",
    "Row conflict in recipients\n  expected payee: {0}\n  stored payee: {1}",
    "Row conflict in preferences\n  expected action: {0}\n  stored action: {1}",
  ],
  [
    "ci",
    "::warning file=deploy.yml,line=81::Waiting for {0} to approve deployment to {2}",
    "::warning file=labels.yml,line=81::Button {0} overflows panel {2}",
  ],
  [
    "helpdesk",
    "[escalation] {0} here. My colleague {1} cannot see the invoice for {2}.",
    "[render] {0} hidden. The shortcut for {1} is missing from {2}.",
  ],
  [
    "billing",
    "Rechnung gesperrt. Vertragspartner {2}, Rückfragen an {0}.",
    "Option gesperrt. Untermenü {2}, Befehl {0}.",
  ],
  [
    "audit",
    "Poprzedni opiekun: {0}\nNowy opiekun: {1}\nDecyzja: odmowa",
    "Poprzedni skrót: {0}\nNowy skrót: {1}\nDecyzja: odmowa",
  ],
  [
    "webhook",
    "payload[0].submittedBy = '{0}'\npayload[0].tenant = '{2}'",
    "payload[0].shortcut = '{0}'\npayload[0].panel = '{2}'",
  ],
  [
    "repeated",
    "SEND to {0} timed out\nRETRY to {0} returned 409",
    "ACTION {0} timed out\nRETRY {0} returned 409",
  ],
  [
    "chat",
    "09:15 {0} » {1}, could you reopen my request?\n09:16 {1} » done",
    "09:15 {0} » button hidden\n09:16 {1} » menu action {1} disabled",
  ],
  [
    "queue",
    "requeue('{2}', '{0}', '{1}') failed at stage 3",
    "bindKeys('{2}', '{0}', '{1}') failed at stage 3",
  ],
  [
    "handoff",
    "Pager: Schichtwechsel / dyżur\n{0} → {1} | {2}",
    "Menu: Tastenkürzel / skrót\n{0} → {1} | {2}",
  ],
] as const;

const representations = (body: string, colored: string) => ({
  plain: body,
  ansi: colored,
  event: JSON.stringify({
    channel: "stderr",
    raw: JSON.stringify({ detail: body, level: "warn" }),
  }),
  markdown: "```log\n" + body + "\n```",
  diff: "@@ -0,0 +1," + body.split("\n").length + " @@\n+" + body.replaceAll("\n", "\n+"),
  inspect: inspect(
    { level: "warn", detail: body },
    { breakLength: 48, colors: true, compact: false },
  ),
});

export const desktopIncidents = () => {
  const rows: Case[] = [];
  const seen = new Set<string>();
  for (const [layout, incident, control] of layouts) {
    for (const [i, group] of parties.entries()) {
      for (const clean of [false, true]) {
        const labels = clean ? controls[i]! : group;
        const template = clean ? control : incident;
        const render = (style: boolean) =>
          template.replace(/\{(\d)\}/g, (_, n: string) => {
            const label = labels[Number(n)]!;
            return style ? "\x1b[36m" + label + "\x1b[0m" : label;
          });
        const panels = representations(render(false), render(true));
        for (const [format, input] of Object.entries(panels)) {
          const id = [layout, i, clean ? "clean" : "positive", format].join("/");
          if (seen.has(input)) throw Error("Duplicate incident: " + id);
          seen.add(input);
          const gold = labels
            .flatMap((label, j) => {
              const offsets = input.split(label);
              if (offsets.length !== template.split("{" + j + "}").length)
                throw Error("Transformed value: " + id);
              if (clean) return [];
              let end = 0;
              return offsets.slice(0, -1).map((part) => {
                const start = end + part.length;
                end = start + label.length;
                return { start, end, type: j === 2 ? "org" : "person" };
              });
            })
            .sort((a, b) => a.start - b.start);
          rows.push({ id, input, format, gold });
        }
      }
    }
  }
  return rows;
};

// A post hoc diagnostic. Remove only emitted SGR commands, leaving line
// breaks, quoting and indentation from inspect intact.
export const plainInspect = () =>
  desktopIncidents()
    .filter((row) => row.format === "inspect")
    .map((row) => {
      const strip = (text: string) => text.replace(new RegExp("\\x1b" + "\\[[0-9;]*m", "g"), "");
      const input = strip(row.input);
      const gold = row.gold.map((mark) => {
        const start = strip(row.input.slice(0, mark.start)).length;
        const end = strip(row.input.slice(0, mark.end)).length;
        if (input.slice(start, end) !== row.input.slice(mark.start, mark.end))
          throw Error("Changed payload");
        return { ...mark, start, end };
      });
      if (input === row.input) throw Error("Expected colored input");
      return { ...row, input, gold };
    });
