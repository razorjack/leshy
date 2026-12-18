import { isGivenName } from "../../src/core/generate/givenNames.ts";
import { fieldsFor } from "../benchmark/corpus.ts";
import type { Case } from "../climb/data.ts";

const layouts = [
  ["named", 'saved user: {"fullName":"@", "retry":false}'],
  ["assignee", "change recorded: assignee=@ | state=sent"],
  ["reviewer", 'ticket event {"reviewer":"@", "flag":1}'],
  ["actor", "X-Actor: @\r\nX-View: compact"],
  ["chat", "@: Can we restart now?\nOperator: Just a minute."],
  ["angle", "<support> done\r\n<@> thanks!"],
  ["phrase", "The report was delegated to @."],
  ["note", "memo: ask @ before approving it"],
  ["quoted", 'enqueue("draft", "@", 428)'],
  ["fragment", 'ctx={"previous":{"value":"@"}}'],
  ["row", "sequence|author|duration\n174|@|6ms"],
  ["directory", "dn: cn=@,ou=People,dc=local"],
  ["footer", "For review\n@\nOperations\n---"],
  ["speaker", "11:24 @: looks fine.\n11:25 Agent: completed."],
  ["patch", "- author is @\n+ status confirmed"],
  ["wrapped", "Error: cannot delegate (@)\n  at batch.queue (app.js:42:8)"],
] as const;

const audit = [
  ["bare", "processed by @"],
  ["quoted", 'processed by "@"'],
  ["approved", "Request approved by @."],
  ["event", "INFO job=4 processed by @ | result=ok"],
  ["german", "INFO erfasst von @\nstatus=ok"],
  ["polish", "Dane przetworzone przez @."],
] as const;

const agents = [
  "Web Server",
  "Order Service",
  "CI Runner",
  "Log Shipper",
  "Event Consumer",
  "Metrics Aggregator",
  "Application Gateway",
  "Audit Collector",
  "Mail Daemon",
  "Customer Portal",
  "Backup Scheduler",
  "Automation User",
  "Webhook Dispatcher",
  "Build Process",
  "Crawler Bot",
  "Security Review",
  "Service Desk",
  "HR Department",
  "Default Administrator",
  "External Tool",
  "API Client",
  "Database Trigger",
  "Central Office",
  "Mobile App",
  "Policy Engine",
  "HTTP Proxy",
  "Root Account",
  "Queue Worker",
  "Generic Handler",
  "Payment Processor",
  "Help Desk",
  "Import Pipeline",
];

export const auditControls = () => {
  const cases: Case[] = [];
  for (const [format, template] of audit) {
    for (const agent of agents.flatMap(spellings)) {
      cases.push({
        id: "agent/" + cases.length,
        format,
        input: template.replace("@", agent),
        gold: [],
      });
    }
  }
  return cases;
};

const alter = (given: string, seed: number) => {
  // Replace one internal letter. Preserve length and all span coordinates.
  for (let attempt = 0; attempt < 26; attempt++) {
    const index = 1 + (seed % (given.length - 2));
    const letter = String.fromCharCode(97 + ((seed + attempt) % 26));
    const changed = given.slice(0, index) + letter + given.slice(index + 1);
    if (!isGivenName(changed)) return changed;
  }
  throw new Error("Cannot construct an out-of-list spelling");
};

const names = () => {
  const values = [];
  const selected = new Set<string>();
  let seed = 910000;
  for (const locale of ["en", "pl", "de"] as const) {
    let count = 0;
    while (count < 64) {
      const { name } = fieldsFor(locale, seed++);
      const [given, surname, ...rest] = name.split(" ");
      if (rest.length || !given || !surname || selected.has(given)) continue;
      if (!/^\p{Lu}\p{Ll}{3,}$/u.test(given) || !isGivenName(given)) continue;
      if (!/^\p{Lu}[\p{L}’-]+$/u.test(surname)) continue;
      selected.add(given);
      values.push({ locale, known: name, altered: alter(given, seed) + " " + surname });
      count++;
    }
  }
  return values;
};

const spellings = (text: string) => [text, text.toLowerCase(), text.toUpperCase()];

export function* spellingPairs(suite: "main" | "audit" = "main"): Generator<[Case, Case], void> {
  let index = 0;
  for (const { known, altered, locale } of names()) {
    const variants = spellings(altered);
    for (const [style, name] of spellings(known).entries()) {
      const changed = variants[style]!;
      if (
        changed.length !== name.length ||
        isGivenName(changed.split(" ")[0]!) ||
        !isGivenName(name.split(" ")[0]!)
      )
        throw new Error("Unmatched case conversion");
      for (const [format, template] of suite === "main" ? layouts : audit) {
        const id = [locale, style, format, index++].join("/");
        const start = template.indexOf("@");
        const gold = [{ start, end: start + name.length, type: "person" }];
        const render = (value: string): Case => ({
          input: template.replace("@", value),
          id,
          format,
          gold,
        });
        yield [render(name), render(changed)];
      }
    }
  }
}
