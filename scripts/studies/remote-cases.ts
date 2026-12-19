import type { PrecisionCase } from "./precision.ts";

// Synthetic collisions by design. Each first column is a technical label.
// The same words, or a subset, can name a different subject on another line.
const labels = [
  "Max Power",
  "Grace Period",
  "Mark Read",
  "Grant Access",
  "Bill Customer",
  "Will Retry",
  "Page Size",
  "Trace Walker",
  "Release Stage",
  "Data Lake",
  "Current Branch",
  "Job Hunter",
  "Insert Link",
  "Clear Field",
  "Case Worker",
  "Mark Price",
  "Stack Trace",
  "Queue Handler",
  "Build Runner",
  "Search Agent",
  "Payment Gateway",
  "Support Desk",
  "Status Notifier",
  "Daily Rate",
];

const sources = {
  button: '<button type="button">@</button>',
  diagnostic: 'AssertionError: expected "@" to be disabled',
  menu: '{"menu":"@","active":true}',
  event: "[10:24] @: 25 ms",
  column: 'feature,enabled\n"@",true',
};
const targets = {
  note: "handoff pending (@)",
  frame: '    at handler.send("@")',
  queue: 'queue=west detail="@"',
  reply: "> @ replied yesterday",
};
const subjects = (index: number) => {
  const label = labels[index]!;
  const other = labels[(index + labels.length / 2) % labels.length]!;
  return {
    exact: label,
    compact: label.replace(" ", ""),
    part: label.split(" ")[1]!,
    rotated: other,
  };
};

const render = (
  id: string,
  technical: string,
  reference: string,
  person: string,
): PrecisionCase => {
  const reverse = id.endsWith("/first");
  const gap = id.includes("/gap/") ? "\n[10:25] DEBUG retry=3, queue=west\n\n" : "\n";
  const input = reverse ? reference + gap + technical : technical + gap + reference;
  const offset = reverse ? reference.length + gap.length : 0;
  const start = (reverse ? 0 : technical.length + gap.length) + reference.indexOf(person);
  return {
    input,
    id,
    format: id.split("/")[1]!,
    gold: [{ start, end: start + person.length, type: "person" }],
    controls: [{ start: offset, end: offset + technical.length }],
  };
};

export const remoteCases = () => {
  const rows: PrecisionCase[] = [];
  for (const [index, label] of labels.entries()) {
    for (const [source, template] of Object.entries(sources)) {
      const technical = template.replace("@", label);
      for (const [target, context] of Object.entries(targets)) {
        for (const [relation, person] of Object.entries(subjects(index))) {
          for (const gap of ["adjacent", "gap"]) {
            for (const order of ["first", "last"]) {
              const id = [index, source, target, relation, gap, order].join("/");
              rows.push(render(id, technical, context.replace("@", person), person));
            }
          }
        }
      }
    }
  }
  return rows;
};
