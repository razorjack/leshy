import type { Case } from "../climb/data.ts";

// Swap one value at a time. Neither side supplies ground truth for the
// other. A company can appear beside a setting, or a name beside a menu.
const rows = [
  ["Pia Guo", "Cedar Works LLC", "Scroll Speed", "Auto Save"],
  ["Muna Hassan", "Kessel & Lehn", "Save Draft", "Copy and Paste"],
  ["Bo Lind", "Stenholm AB", "Dark Theme", "Control Group"],
  ["Roger Alba", "Ruiz, Cano and Lara", "Reload Window", "Read - Write"],
  ["莉奈 吉川", "Yama Holdings Ltd.", "User Profile", "Users and Roles"],
  ["Daria Leśniak", "Cis Sp. z o.o.", "Admin Console", "User Group"],
  ["Liang Wu", "Vale Group", "System Health", "Import - Export"],
  ["Bayan Rashid", "Özlük GmbH", "Root Folder", "New Folder"],
  ["Ari Fein", "Lake - Blain", "Daily Digest", "Email Preferences"],
  ["Elisa D’Arco", "Valdo S.p.A.", "Default Layout", "Tools and Settings"],
  ["Nhu Lê", "Cloudvine Pty Ltd.", "Disk Usage", "Memory Limit"],
  ["Aria Cabral", "Lugo S.L.", "New Window", "Privacy and Security"],
  ["Нина Волкова", "Rosa SARL", "Reset View", "Failure Report"],
  ["Robin Best", "Haven-Hill", "Current Branch", "Access Group"],
  ["Éva Németh", "Oak and Sons", "Grace Period", "Development Mode"],
  ["Adel Zaki", "Anker AG", "Last Update", "Target Group"],
  ["Ina Reiter", "Urban und Thiel", "Load Balancer", "North - South"],
  ["Cem Kaya", "Kayan B.V.", "Quick Start", "Run Tests"],
  ["Leena Saar", "Wiegand GmbH & Co. KG", "Clear Cache", "Read Only"],
  ["Huy Lưu", "Aqua S.A.", "Sync Enabled", "Save As"],
  ["Ava Mbeki", "Roché, Bell & Knox", "Trace Level", "Errors and Warnings"],
  ["Min Seo", "Pulse Labs", "Main Page", "Advanced Search"],
  ["Søren Lund", "Kvist Group", "Login Screen", "Security Group"],
  ["Vera Alves", "Praia Ltda.", "Server Status", "Health Check"],
  ["Márta Biro", "Arc Inc.", "Bill Payment", "Billing History"],
  ["Jiang Wen", "Bright Star", "Retry Later", "Cash Flow"],
  ["Ewa Łukasik", "Kruk-Kania", "Begin Session", "End Session"],
  ["Joana Reis", "Blue Ember PLC", "Header Color", "Black and White"],
  ["Hana Maly", "Modra s.r.o.", "Source File", "Destination File"],
  ["Wade Archer", "Peak LLP", "Mark Read", "Research and Development"],
  ["Sevda Yılmaz", "Zirve - Vadi", "North America", "East - West"],
  ["Efe Akin", "Jetfield Corp.", "Change Owner", "Member List"],
] as const;

const layouts = {
  error: 'ImportFault(9, "$P", "$O")\n  at jobs.take (job.js:19:2)',
  call: 'store.put("$O", "$P", false)',
  trace: "MappingError('$P', '$O')\r\n  File \"merge.py\", line 18",
  array: 'items=["$P", "$O", "ok"]',
  reverse: '{"tags":["$O","$P"]}',
  patch: '{"previous":"$P","next":"$O"}',
  nested: JSON.stringify({ payload: JSON.stringify({ from: "$O", to: "$P" }) }),
  properties: 'buffer { left { text: "$P" } right { text: "$O" } }',
  slash: '📎 label="$P / $O"',
  arrow: "$O → $P",
  reverseArrow: "delta: $P -> $O",
  bracket: "history: $P [$O]",
  grouped: "detail: $O ($P)",
  columns: "entry;value;target\n7;$P;$O",
  independent: 'origin="$P"\r\nlevel=INFO\r\nresult="$O"',
  separate: 'setText("$P")\nchangeView("$O")',
};

const variants = (value: string) => [value, value.toLowerCase(), value.toUpperCase()];

export const neighborSlots = () => {
  const cases = [];
  for (const [format, template] of Object.entries(layouts)) {
    for (const [index, [person, company, label, setting]] of rows.entries()) {
      for (const [style, name] of variants(person).entries()) {
        for (const group of ["both", "person", "org", "neither"]) {
          const personal = group === "both" || group === "person";
          const business = group === "both" || group === "org";
          const left = personal ? name : variants(label)[style]!;
          const right = business ? company : setting;
          const input = template.replace("$P", left).replace("$O", right);
          const gold: Case["gold"] = [];
          const position = (type: string, value: string) => {
            const start = input.indexOf(value);
            if (start < 0 || input.lastIndexOf(value) !== start) throw new Error("Ambiguous probe");
            return { type, start, end: start + value.length };
          };
          const first = position("person", left);
          const second = position("org", right);
          if (personal) gold.push(first);
          if (business) gold.push(second);
          gold.sort((a, b) => a.start - b.start);
          const example: Case = {
            id: ["neighbors", format, index, style, group].join("/"),
            format,
            input,
            gold,
          };
          cases.push({ example, first, second });
        }
      }
    }
  }
  return cases;
};

export const neighborProbes = () => neighborSlots().map(({ example }) => example);
