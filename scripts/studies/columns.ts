import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: [
    "Save As",
    "Open Table",
    "Command Palette",
    "User Group",
    "Download File",
    "Edit Profile",
    "Clear History",
    "Advanced Search",
    "Lock Screen",
    "Show Report",
    "Remote Desktop",
    "Customer Service",
    "Job Worker",
    "Job Watcher",
    "Job Manager",
    "Job Runner",
    "Job Scheduler",
    "Job Queue",
    "Build Agent",
    "Package Registry",
    "Local Admin",
    "Data Export",
    "Network Monitor",
    "Desktop Settings",
  ],
  confirm: [
    "Export As",
    "Open Sheet",
    "Color Palette",
    "Resource Group",
    "Upload Image",
    "Edit Settings",
    "Clear Cache",
    "Saved Searches",
    "Welcome Screen",
    "Print Document",
    "Remote Access",
    "Service Desk",
    "Job Agent",
    "Job Listener",
    "Job Handler",
    "Job Server",
    "Job Controller",
    "Job Service",
    "Test Runner",
    "Container Registry",
    "Local User",
    "File Import",
    "Process Monitor",
    "Display Settings",
  ],
};
const people = {
  explore: ["Job Taylor", "Hana Koch", "Wen Sun", "Miranda Park", "Céline West", "Ewa Rogal"],
  confirm: ["Job Thomas", "Hugo Petit", "Jin Lee", "Nadia Lane", "René Blanc", "Ola Krawiec"],
};
type Split = keyof typeof vocabulary;

const frames = (split: Split, role: string) => {
  const company = split === "explore" ? "company" : "organization";
  const user = split === "explore" ? "username" : "login";
  return {
    clean: "id|" + role + "|active\n42|@|true",
    repeated: "id|" + role + "|active\n42|@|true\n43|@|false",
    party: "id|" + company + "|active\n42|#|true",
    person: "id|full_name|active\n42|$|true",
    beside: "id|" + role + "|full_name\n42|@|$",
    before: company + "|" + role + "|count\n#|@|42",
    second: "id|" + role + "|active\n42|@|true\nid|" + user + "|active\n43|%|false",
    after: "id|" + role + "|active\n42|@|true\nid|" + company + "|active\n43|#|false",
    skew: "id|" + role + "|active\n42|@|true\nid|full_name|active\n43|extra|$|false",
    suffix: "id|" + role + "|active\n42|&|true",
  };
};

const render = (split: Split, item: number, style: number, layout: number) => {
  const phrase = vocabulary[split][item]!;
  const label = [phrase, phrase.toLowerCase(), phrase.toUpperCase(), phrase.replace(" ", "  ")][
    style
  ]!;
  const name = people[split][item % people[split].length]!;
  const fields = {
    "@": [label, "control"],
    "#": [label, "org"],
    $: [name, "person"],
    "%": ["dev" + (item + 73) + "_x", "username"],
    "&": [label + (split === "explore" ? " GmbH" : " LLC"), "org"],
  } as const;
  const role = (
    split === "explore" ? ["button", "action", "category"] : ["menu", "label", "caption"]
  )[layout % 3]!;
  const separator = [",", ",", ";", "\t", "|", ";"][layout]!;
  const quote = [0, 1, 2].includes(layout) ? '"' : "";
  const eol = (layout + Number(split === "confirm")) % 2 ? "\r\n" : "\n";
  const rows: PrecisionCase[] = [];
  for (const [format, template] of Object.entries(frames(split, role))) {
    const id = [split, item, style, layout, format].join("/");
    const row: PrecisionCase = { input: "", id, format, gold: [], controls: [] };
    for (const part of template.split(/([@#$%&])/)) {
      if (!Object.hasOwn(fields, part)) {
        row.input += part.replaceAll("|", separator).replaceAll("\n", eol);
        continue;
      }
      const [text, type] = fields[part as keyof typeof fields];
      row.input += quote;
      const start = row.input.length;
      row.input += text;
      const end = row.input.length;
      row.input += quote;
      if (type === "control") row.controls.push({ start, end });
      else row.gold.push({ start, end, type });
    }
    rows.push(row);
  }
  return rows;
};

export const columnCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const item of vocabulary[split].keys())
    for (let style = 0; style < 4; style++)
      for (let layout = 0; layout < 6; layout++) rows.push(...render(split, item, style, layout));
  return rows;
};
