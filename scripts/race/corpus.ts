import { developmentCases, type Case, type Templates } from "../climb/data.ts";
import { additional } from "../climb/extended.ts";
import { validationCases } from "../climb/validation.ts";

const messages = {
  en: ["Reassigned to", "New location", "opened a dispute with", "Review required"],
  de: ["Neu zugewiesen an", "Neuer Standort", "meldet ein Problem mit", "Prüfung erforderlich"],
  pl: ["Przypisano do", "Nowa lokalizacja", "zgłasza problem z", "Wymagana kontrola"],
} as const;

const samples: Templates = (locale, serial) => {
  const [to, location, dispute, status] = messages[locale];
  const prefix = "[" + serial + "] ";
  const noise =
    serial % 8 ? "" : Array.from({ length: 90 }, (_, i) => "sync block=" + i).join("\r\n");
  const component = [
    "Message Broker",
    "Feature Toggle",
    "Traffic Monitor",
    "Background Task",
    "Access Log",
  ][serial % 5];
  return {
    span: prefix + "otel.attribute enduser.display_name={name} peer.service={org}",
    hunk: "@@ -" + serial + " +1 @@\n- empty\n+ " + to + " {name} [{org}]",
    traceback:
      "InvalidTransition(" + serial + ", '{name}', '{org}')\n  File \"worker.py\", line 38",
    auditTrail: prefix + "{name} " + dispute + " {org}. " + to + " {name}.",
    pipe: "case|account holder|billing address\r\n" + serial + "|{name}|{address}",
    metadata: JSON.stringify({ rev: serial, tags: ["{org}", "{name}", "{email}"] }),
    proto: "change { id: " + serial + ' from { title: "{org}" } to { title: "{name}" } }',
    header: "POST /jobs/" + serial + "\r\nX-Approver: {name} <{email}>\r\nX-Origin: {ip}",
    backtrace: prefix + "🧭 " + location + " → {address}\n  ↳ {org}",
    change: JSON.stringify({
      id: serial,
      patch: JSON.stringify({ before: "{name}", after: "{org}" }),
    }),
    footer: prefix + "----\n{name}\n{org}\n{address}\n{email}\n----",
    transcript: prefix + "<{name}> " + status + "\r\n<bot> ok\r\n<{name}> 👍",
    form: "action=archive&ref=" + serial + "&recipient={name}&reply={email}",
    incident: prefix + "### " + status + "\n* **" + to + "** [{name}](mailto:{email})",
    logTail: prefix + "on-call={name}\r\n" + noise + "\r\n" + to + " {name}",
    stream:
      JSON.stringify({ seq: serial, value: "{name}" }) +
      "\n" +
      JSON.stringify({ seq: serial + 1, value: "{address}" }),
    directory: "dn: cn={name},o={org}\nuid: " + serial + "\nmail: {email}",
    receipt: "🧾 " + prefix + "{org} → {name} (" + location + ": {address})",
    queue: prefix + 'relay: "{name}" <{email}> → "{org}"',
    exceptionDetail: prefix + "Rejected row ({name} ; {org} ; {email})\nCaused by: " + status,
    cleanPatch: prefix + "- " + component + "\n+ " + status,
    cleanSql: "UPDATE tasks SET state='BLOCKED' WHERE seq=" + serial + ";",
    cleanProto: "job { ref: " + serial + ' label: "' + component + '" }',
    cleanTest: prefix + "FAIL " + component + " > should render " + status,
    cleanLog: prefix + "Node Drain: rolling restart\nHealth Check: OK",
    cleanObject: JSON.stringify({
      ref: serial,
      displayName: component,
      type: "widget",
      owner: null,
    }),
  };
};

const checks: Templates = (locale, serial) => {
  const [to, location, , status] = messages[locale];
  const id = "ref-" + serial;
  return {
    csvAudit: "change;before;after\n" + id + ';"{name}";"{org}"',
    taskCard: "## " + id + "\n- [ ] " + to + " **{name}** @ {org}",
    update: JSON.stringify({ key: id, delta: { holder: ["{name}", null], site: "{address}" } }),
    query: "SELECT '" + id + "' AS id, '{name}' AS manager, '{email}' AS contact;",
    envelope: id + " <shipment recipient='{name}'><to>{address}</to></shipment>",
    mention: id + " @{name} / " + status + " / cc: {name} <{email}>",
    stack: "at Route.apply(" + id + ", {org})\n  caused by: " + location + " {address}",
    notification: "🔔 " + id + "\r\n({org}) " + to + ": {name}",
    domain: "trace=" + id + ' user="{name}" origin={ip} via="{org}"',
    watch: id + "\nwatchers:\n  - {name}\n  - {email}",
    cleanResponse: "HTTP/2 204\r\nX-Correlation: " + id + "\r\nX-Mode: Safe Mode",
    cleanBuild: id + " :: Test Runner :: " + status,
    cleanFlag: JSON.stringify({
      run: id,
      menu: ["Edit Profile", "Account Overview", "Request History"],
    }),
    cleanType: "type LoadFailure = { name: string, reason: string } // " + id,
  };
};

export const development = (): Case[] => [
  ...developmentCases(),
  ...additional(
    samples,
    [
      "Mireia D'Souza",
      "Xinyi Yusuf",
      "Błażej de León",
      "Sára Kimura",
      "Tal Ben Zvi",
      "Félix M’Baye",
      "Rui-Lin Xu",
      "Anouk van Os",
      "Jiří Otero",
      "Hà Trương",
      "Nino Bianchi",
      "Inés Rojas",
      "Neha Pillai",
      "Zaid Aït Ali",
      "Mika Åström",
      "Cécile Umeh",
    ],
    120000,
    48,
  ),
];

export const validation = (): Case[] => [
  ...validationCases(),
  ...additional(
    checks,
    [
      "Ida Lindén",
      "Harun Demirci",
      "Zoja Walczak",
      "Nóra de Sá",
      "An Mei Tan",
      "Jasna Kovač",
      "Chloé Boone",
      "Dae-Hyun Lim",
      "Béla Costa",
      "Lâm Phan",
      "Malik N’Diaye",
      "Kiran Gupta",
      "Silja van Dijk",
    ],
    140000,
    24,
  ),
];
