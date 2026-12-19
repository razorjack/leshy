import type { PrecisionCase } from "./precision.ts";

const examples = [
  ["Nora Branch", "Select Branch"],
  ["Morgan Price", "Total Price"],
  ["Ada Jenkins", "Configure Jenkins"],
  ["Tara Field", "Required Field"],
  ["Eli Baker", "Image Baker"],
  ["Mina Powers", "Admin Powers"],
  ["Camille Marché", "Nouveau Marché"],
  ["Rose Berger", "Configuration Berger"],
  ["Marta König", "Status König"],
  ["Aron Kříž", "Modul Kříž"],
  ["Zoë Winter", "Enable Winter"],
  ["Tú Nguyễn", "Queue Nguyễn"],
] as const;
const headings = {
  symmetric: "== @ ==",
  short: "===@===",
  indented: "  ===== @ =====  ",
  underline: "@\n============",
  crlf: "  @\r\n  ==========\r\n",
  block: "========\n@\n========",
};
const assignments = {
  equal: "@ = ok",
  compare: "@ == previous",
  strict: "@ === current",
  arrow: "@ => pending",
  quoted: '"@" = true',
  ruby: '"@" => true',
};

type Role = "person" | "technical" | "key";
const records = (role: Role, index: number, templates: Record<string, string>) => {
  const [name, label] = examples[index]!;
  const field = 'full_name="' + name + '"';
  const base = role === "technical" ? label : name;
  const rows: PrecisionCase[] = [];
  for (const [layout, template] of Object.entries(templates)) {
    for (const [style, value] of [base, base.toLowerCase(), base.toUpperCase()].entries()) {
      const fragment = template.replace("@", value);
      for (const first of [true, false]) {
        const gap = "\nstate=ready\n";
        const input = first ? field + gap + fragment : fragment + gap + field;
        const fieldStart = (first ? 0 : fragment.length + gap.length) + 'full_name="'.length;
        const start = (first ? field.length + gap.length : 0) + template.indexOf("@");
        const part = { start, end: start + value.length };
        const gold = [{ start: fieldStart, end: fieldStart + name.length, type: "person" }];
        if (role === "person") gold.push({ ...part, type: "person" });
        gold.sort((left, right) => left.start - right.start);
        const id = [role, index, layout, style, first ? "before" : "after"].join("/");
        rows.push({
          id,
          input,
          format: role + "/" + layout,
          gold,
          controls: role === "person" ? [] : [part],
        });
      }
    }
  }
  return rows;
};

export const bannerCases = (role: Role) =>
  examples.flatMap((_, index) => records(role, index, role === "key" ? assignments : headings));
