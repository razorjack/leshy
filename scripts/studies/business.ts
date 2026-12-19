import type { PrecisionCase } from "./precision.ts";

const forms = [
  "GmbH",
  "GmbH & Co. KG",
  "AG",
  "KG",
  "UG",
  "GbR",
  "SE",
  "LLC",
  "LLP",
  "PLC",
  "Inc.",
  "Ltd.",
  "S.A.",
  "S.L.",
  "s.r.o.",
  "Sp. z o.o.",
  "S.A.R.L.",
  "SARL",
  "S.r.l.",
  "S.p.A.",
  "B.V.",
  "N.V.",
  "Ltda.",
  "AB",
];

const layouts = {
  explore: {
    property: 'key=value vendor="$" retries=2',
    data: '{"id":#,"subject":"$","role":"admin"}',
    shell: "export DESCRIPTION='$'",
    mail: "Subject: $\r\nPriority: normal",
    status: 'INFO message="Reset"\n- pending\n+ $',
    row: "id;description;total\n#;$;70",
    sort: 'sort("$", 7, false)',
    tuple: '{"attributes":["open","$"]}',
    trace: "StoreFailure: $\n    at jobs.get (q.js:4)",
    text: '<p class="notice">$</p>',
    ticket: "Ticket # routed to $ (urgent)",
    encoded: JSON.stringify({ log: JSON.stringify({ topic: "$", key: 3 }) }),
  },
  confirm: {
    notice: 'WARN origin=system context="$" took=7ms',
    event: '{"source":"$","active":true,"attempt":#}',
    setting: "title = '$'",
    header: "X-Description: $\nStatus: closed",
    patch: "@@ -1,2 +1,2 @@\r\n- $\r\n+ archived",
    csv: 'seq,token,name_of_field\r\n#,"$",metadata',
    call: "store.add(#, '$', null)",
    values: 'change = ["pending", "$"]',
    exception: "ApplicationError: $\r\nCaused by: Internal error",
    node: "<section><b>$</b></section>",
    order: "Payment from $ | completed",
    escaped: JSON.stringify({ body: JSON.stringify({ target: "$", code: 404 }) }),
  },
};

const bases = {
  explore: [
    "Cinder & Oak",
    "Blue Reef",
    "Osterwald",
    "Nova 42",
    "Część Wspólna",
    "Cache Agent",
    "Fern, Kirk and Vale",
    "León Verde",
  ],
  confirm: [
    "Sierra 9",
    "Nebel und Sohn",
    "Anselm & Noor",
    "Maple Crescent",
    "Żółty Port",
    "Alert Dispatcher",
    "Zürcher Hof",
    "Luís e Silva",
  ],
};
const controls = {
  explore: [
    "Total: 7 KG",
    "18 KB",
    "Region SE",
    "Storage 12 GB",
    "Unit: KG",
    "status OK",
    "Legal form: GmbH",
    "Type: LLC",
    "en-US",
    "Connection reset",
    "KB",
    "SELECT COALESCE",
  ],
  confirm: [
    "Size: 64 KB",
    "Weight 4 KG",
    "Direction SE",
    "Priority AB",
    "Limit: 80 MB",
    "pending",
    "Entity type: Inc.",
    "Suffix: Ltd.",
    "nl-NL",
    "Count: 6",
    "Default locale",
    "Country: SE",
  ],
};
type Split = keyof typeof layouts;

const slots = (split: Split) => {
  const companies = bases[split].flatMap((name) =>
    forms.flatMap((form) => {
      const full = name + " " + form;
      return [full, full.toUpperCase(), full.toLowerCase()].map((text) => ({
        text,
        company: true,
      }));
    }),
  );
  return [...companies, ...controls[split].map((text) => ({ text, company: false }))];
};

export const businessCases = (split: Split) => {
  const values = slots(split);
  const rows: PrecisionCase[] = [];
  for (const [format, template] of Object.entries(layouts[split])) {
    for (const [serial, { text, company }] of values.entries()) {
      const id = [split, format, serial].join("/");
      const prefix = "ref=" + (10000 + serial) + "\n";
      const body = template.replace("#", String(serial));
      const start = prefix.length + body.indexOf("$");
      const span = { start, end: start + text.length };
      const row: PrecisionCase = {
        input: prefix + body.replace("$", text),
        id,
        format,
        gold: [],
        controls: [],
      };
      if (company) row.gold.push({ ...span, type: "org" });
      else row.controls.push(span);
      rows.push(row);
    }
  }
  return rows;
};
