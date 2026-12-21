import type { Case } from "../climb/data.ts";

// The same spelling denotes a supplier or a technical control. Each pair
// keeps the literal fixed and changes only the evidence for its role.
const names = [
  "Signal Flow",
  "Load Balancer",
  "Terminal Window",
  "Patch Notes",
  "Thread Pool",
  "Backup Plan",
  "Event Store",
  "Grid Engine",
  "Task Manager",
  "Runtime Tools",
  "Pixel Studio",
  "Data Bridge",
  "Will Grant",
  "Grace Field",
  "Mark Lane",
  "Rose Page",
  "Bill Gateson",
  "Summer Park",
  "Cloud Harbor",
  "Window Service",
  "Open Archive",
  "Bright Path",
  "Batch Jobs",
  "Memory Map",
];
const pairs = [
  ["Our contractor ~: invoice overdue", "Toolbar entry ~: shortcut unavailable"],
  ["~: the customer renewed yesterday", "~: the toggle is greyed out"],
  ['audit.vendorLegalName = "~"', 'audit.commandCaption = "~"'],
  ["Repro supplied by ~ yesterday", "Repro generated with ~ yesterday"],
  ["The bill lists ~ as the beneficiary.", "The menu lists ~ as the default."],
  ["Kunde ~ hat den Beleg angefordert.", "Funktion ~ wurde deaktiviert."],
  ["Invoice issued to [~]", "Cannot open [~]"],
  ["Le bénéficiaire est ~.", "La commande est ~."],
];
const paint = (value: string) => "\x1b[38;5;172m" + value + "\x1b[0m";

export const challenge = (): Case[] => {
  const rows: Case[] = [];
  for (const [i, name] of names.entries()) {
    for (const [j, pair] of pairs.entries()) {
      for (const [side, pattern] of pair.entries()) {
        const [first, second] = name.split(" ") as [string, string];
        const layouts = {
          plain: name,
          block: name,
          target: paint(name),
          split: paint(first) + " " + paint(second),
        };
        for (const [format, value] of Object.entries(layouts)) {
          const line = pattern.replace("~", value);
          const input = format === "block" ? paint(line) : line;
          const parts = format === "split" ? [first, second] : [name];
          let cursor = 0;
          const gold = side
            ? []
            : parts.map((part) => {
                const start = input.indexOf(part, cursor);
                if (start < 0) throw Error("Lost challenge value");
                cursor = start + part.length;
                return { start, end: cursor, type: i >= 12 && i < 18 ? "person" : "org" };
              });
          rows.push({ input, format, gold, id: [i, j, side, format].join("/") });
        }
      }
    }
  }
  return rows;
};

// A UI caption can itself be personal data. Cross the same field values
// with documented sources so the key alone cannot determine the label.
const captionValues = [
  "Alex Marsh",
  "Judith Schneider",
  "Roman Forest",
  "Miles Austin",
  "Robin Green",
  "Victor Young",
  "Chart Builder",
  "Atlas Search",
  "Project Compass",
  "Access Point",
  "Quick Print",
  "Remote Desktop",
  "Power Tools",
  "Sheet Music",
  "Work Station",
  "Office Space",
];
export const captions = (): Case[] => {
  const frames = [
    ['Invoice recipient copied into button: "~"', 'Disabled button: "~"'],
    [
      '// customer name from CRM\nwidget.caption = "~"',
      '// translated resource\nwidget.caption = "~"',
    ],
    ["Contact picker shows a real name in menu item ~", "Accessibility test for menu item ~"],
    ['{"source":"payee.fullName","tooltip":"~"}', '{"source":"i18n","tooltip":"~"}'],
    ["The shortcut ~ is named after the client.", "The shortcut ~ is hidden."],
    ['// account holder name\n tabLabel = "~"', '// translated navigation\n tabLabel = "~"'],
  ];
  const rows: Case[] = [];
  for (const [i, name] of captionValues.entries())
    for (const [j, pair] of frames.entries()) {
      for (const [side, line] of pair.entries()) {
        for (const [format, input] of Object.entries({
          plain: line.replace("~", name),
          block: paint(line.replace("~", name)),
          target: line.replace("~", paint(name)),
        })) {
          const start = input.indexOf(name);
          rows.push({
            input,
            format,
            id: [i, j, side, format].join("/"),
            gold: side ? [] : [{ start, end: start + name.length, type: i < 6 ? "person" : "org" }],
          });
        }
      }
    }
  return rows;
};

export const pairedCaptions = (): Case[] => {
  const frames = [
    ["button ~ in panel Alert Settings", "This button displays the account holder."],
    ['menu item "~" beside command Clear Filters', "Menu entries use each recipient's full name."],
    ["tab ~ | shortcut Next Page", "Each tab is named after the supplier."],
    ['{"caption":"~","tooltip":"Close Account"}', "The caption is the customer name."],
    ["panel ~ contains button View Order", "Panels show the vendor's legal name."],
    ["dialog ~, toggle Read Only", "The title is taken from the payee field."],
  ] as const;
  return displayCases(captionValues, 6, frames);
};

const displayCases = (
  values: string[],
  typeBoundary: number,
  frames: readonly (readonly [string, string])[],
  control = "All labels are static translation strings.",
): Case[] => {
  const rows: Case[] = [];
  for (const [i, name] of values.entries())
    for (const [j, [line, note]] of frames.entries()) {
      for (const sensitive of [false, true]) {
        const prefix = (sensitive ? note : control) + "\n";
        const text = prefix + line.replace("~", name);
        for (const [format, input] of Object.entries({
          plain: text,
          block: paint(text),
          target: prefix + line.replace("~", paint(name)),
        })) {
          const start = input.indexOf(name);
          rows.push({
            input,
            format,
            id: [i, j, sensitive, format].join("/"),
            gold: sensitive
              ? [{ start, end: start + name.length, type: i < typeBoundary ? "person" : "org" }]
              : [],
          });
        }
      }
    }
  return rows;
};

// Reuse the same display names in the user list and in the built-in
// command palette. Include controls named after people.
export const palette = (): Case[] => {
  const names = [
    "Alan Kay",
    "Maria Nielsen",
    "Nora Vogel",
    "James Cole",
    "Jane Smith",
    "Lee Harper",
    "Save Changes",
    "Remove User",
    "Show Details",
    "Edit Profile",
    "Open File",
    "Export Data",
    "Reset Password",
    "Copy Link",
    "Select Folder",
    "View Logs",
    "Create Project",
    "Delete Account",
  ];
  const frames = [
    ["button ~ disabled", "This button is named after its owner."],
    ['caption="~"', "Display the registered business name."],
    ["Command: ~", "User-created commands include the operator's name."],
    ['menu item "~" could not be found', "The menu displays the sender."],
    ["panel ~ at index 3", "Each panel identifies a claimant."],
    ["tooltip: ~", "The tooltip shows the name on the invoice."],
  ] as const;
  return displayCases(names, 6, frames, "Built-in command palette.");
};

export const tails = (): Case[] => {
  const names = [
    "london",
    "Paris",
    "San Diego",
    "łódź",
    "zürich",
    "Main Street",
    "avenue de clichy",
    "baker street",
    "Oak Road 12",
    "Rosenstraße 8",
    "Nieuwe Kerkstraat",
    "104 Grove Ln",
  ];
  const frames = [
    ["Last known location: ", "job status: "],
    ["The parcel arrived in ", "the task is now "],
    ["Standort: ", "Menüpunkt wurde "],
    ["Sent to ", "request "],
    ["address=", "result="],
    ["user lives at ", "upload "],
  ] as const;
  const rows: Case[] = [];
  for (const [i, name] of names.entries())
    for (const [j, pair] of frames.entries()) {
      for (const [side, prefix] of pair.entries()) {
        const value = side
          ? ["completed", "aborted", "entfernt", "cancelled", "unknown", "skipped"][j]!
          : name;
        for (const [format, head] of Object.entries({
          plain: "INFO ",
          level: paint("INFO") + " ",
          both: paint("INFO") + " " + paint("step") + " ",
          prefix: "INFO " + paint(prefix),
        })) {
          const start = head + (format === "prefix" ? "" : prefix);
          if (side && i) continue;
          rows.push({
            id: [i, j, side, format].join("/"),
            format,
            input: start + value + ".",
            gold: side
              ? []
              : [{ start: start.length, end: start.length + value.length, type: "address" }],
          });
        }
      }
    }
  return rows;
};

export const locations = (): Case[] => {
  const pairs = [
    ["reading", "reading"],
    ["split", "split"],
    ["nice", "nice"],
    ["mobile", "mobile"],
    ["bath", "ready"],
    ["boston", "retrying"],
    ["berlin", "removed"],
    ["essen", "angelegt"],
    ["zug", "abgeschlossen"],
    ["münchen", "gelöscht"],
    ["savannah", "pending"],
    ["victoria", "offline"],
  ];
  const formats = [
    ["dispatch for ", "thread state "],
    ["customer moved to ", "worker is "],
    ["recipient location: ", "job state: "],
    ["destination=", "phase="],
    ["versandt nach ", "vorgang "],
    ["office | ", "process | "],
  ] as const;
  const rows: Case[] = [];
  for (const [i, pair] of pairs.entries())
    for (const [j, layout] of formats.entries()) {
      for (const [side, value] of pair.entries()) {
        const prefix = layout[side]!;
        for (const [format, head] of Object.entries({
          plain: "DEBUG " + prefix,
          level: paint("DEBUG") + " " + prefix,
          context: paint("DEBUG") + " " + paint("sync") + " " + prefix,
          prefix: "DEBUG " + paint(prefix),
        })) {
          rows.push({
            id: [i, j, side, format].join("/"),
            format,
            input: head + value + ".",
            gold: side
              ? []
              : [{ start: head.length, end: head.length + value.length, type: "address" }],
          });
        }
      }
    }
  return rows;
};
