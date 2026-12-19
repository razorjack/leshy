const people = [
  ["Nora", "Reyes", "Marta", "Ortega"],
  ["Aria", "Bennett", "Derek", "Malik"],
  ["Diego", "Moretti", "Lena", "Kaufmann"],
  ["Irena", "Kováč", "Rosa", "Król"],
  ["Mina", "Fujita", "Hana", "Ito"],
  ["Simon", "Rahman", "Bea", "Cohen"],
  ["Clara", "Dubois", "Amélie", "Martel"],
  ["Sofia", "Mendes", "Rafael", "Silva"],
  ["Lukas", "Richter", "Helena", "Becker"],
  ["Tariq", "Mahmoud", "Zara", "Basri"],
  ["Maya", "Petrova", "Lara", "Sorokin"],
  ["Oscar", "Lindgren", "Freya", "Solberg"],
  ["Will", "Turner", "Inez", "Davies"],
  ["June", "Bloom", "Eric", "Kerr"],
  ["Hope", "Stone", "Irina", "Popov"],
  ["Max", "Baker", "Ravi", "Desai"],
  ["陳", "美玲", "李", "小明"],
  ["여진", "최", "유리", "강"],
  ["سليم", "ناصر", "هاني", "خليل"],
  ["अमृता", "पटेल", "रश्मि", "खान"],
] as const;

const messages = [
  ["contact", "Thanks, @!"],
  ["contact", "I asked @ about it."],
  ["narrative", "The last reply was from @."],
  ["narrative", "@ will file the incident report."],
  ["technical", 'click("@")'],
  ["technical", "The menu label is @."],
] as const;

const layouts = {
  compact: ['full_name="%" note="~"', "\n"],
  paragraph: ['full_name="%"\n~', "\n\n"],
  block: ["- agent:\n    full_name: %\n    note: ~", "\n"],
  json: ['{"full_name":"%","note":"~"}', "\n"],
  report: ['contact_name="%"\r\nstatus=closed\r\ncomment=~', "\r\n---\r\n"],
  transcript: ['[08:17] full_name="%"\n[08:18] ~', "\n[08:19] ===\n"],
} as const;

type Layout = keyof typeof layouts;
type Range = { start: number; end: number };
export type OwnerRow = {
  id: string;
  input: string;
  layout: Layout;
  role: (typeof messages)[number][0];
  part: "first" | "last";
  relation: "shared" | "unique";
  order: "before" | "after";
  local: Range;
  remote: Range;
  target: Range;
};

const render = (layout: Layout, name: string, message: string) => {
  const pattern = layouts[layout][0];
  const text = layout === "json" ? JSON.stringify(message).slice(1, -1) : message;
  return pattern.replace("%", name).replace("~", text);
};

const locate = (input: string, word: string, offset: number) => {
  const start = input.indexOf(word);
  if (start < 0) throw Error("Text missing from record");
  return { start: offset + start, end: offset + start + word.length };
};

const makeRows = (index: number, layout: Layout, message: number, part: 0 | 1) => {
  const [first, last, otherFirst, otherLast] = people[index]!;
  const localName = first + " " + last;
  const alias = part === 0 ? first : last;
  const [role, phrase] = messages[message]!;
  const body = render(layout, localName, phrase);
  const localRecord = body.replace("@", alias);
  const separator = layouts[layout][1];
  const result: OwnerRow[] = [];
  for (const relation of ["shared", "unique"] as const) {
    const sameFirst = part === 0 && relation === "shared";
    const sameLast = part === 1 && relation === "shared";
    const remoteName = (sameFirst ? first : otherFirst) + " " + (sameLast ? last : otherLast);
    const remoteRecord = render(layout, remoteName, "No further action.");
    for (const order of ["before", "after"] as const) {
      const remoteFirst = order === "before";
      const input = (remoteFirst ? [remoteRecord, localRecord] : [localRecord, remoteRecord]).join(
        separator,
      );
      const localStart = remoteFirst ? remoteRecord.length + separator.length : 0;
      const remoteStart = remoteFirst ? 0 : localRecord.length + separator.length;
      const start = localStart + body.indexOf("@");
      result.push({
        id: [index, layout, message, part, relation, order].join("/"),
        input,
        layout,
        role,
        part: part === 0 ? "first" : "last",
        relation,
        order,
        local: locate(localRecord, localName, localStart),
        remote: locate(remoteRecord, remoteName, remoteStart),
        target: { start, end: start + alias.length },
      });
    }
  }
  return result;
};

export const ownerRows = () => {
  const rows: OwnerRow[] = [];
  for (const layout of Object.keys(layouts) as Layout[]) {
    for (const index of people.keys()) {
      for (const message of messages.keys()) {
        rows.push(...makeRows(index, layout, message, 0), ...makeRows(index, layout, message, 1));
      }
    }
  }
  return rows;
};
