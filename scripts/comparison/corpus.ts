import { render, type Example } from "../benchmark/corpus.ts";

const lexicons = {
  en: {
    first:
      "Lena|Malik|Sophie|Tamsin|Hugo|Nia|Adrian|Vikram|Kenji|Orla|Lev|Cora|Suki|Luz|Yara|Maeve",
    last: "Calder|Baird|Hsu|O’Neill|de Silva|Haddad|Ito|Kapur|McRae|Okoye|Park|Valdés|Mensah|Wong|Nadir|Patel",
    place: "Briar|Birch|Eastgate|Cedar|Chalk|Moss|Ash|Oak",
    trade: "Analytics|Repair|Freight|Textiles|Works|Foundry|Studio|Pharmacy",
    forms: ["Ltd", "Inc", "LLP", "Co."],
    cities: ["Bristol", "Dover", "Leeds", "York"],
    note: "The refund went to",
    sign: "Prepared for",
    by: "handled by",
    via: "through",
    status: "Can we reopen this?",
    destination: "Returns dock",
    clean: "Network Settings",
  },
  pl: {
    first:
      "Ewelina|Mikołaj|Dagmara|Olaf|Ada|Borys|Urszula|Roman|Marcelina|Dariusz|Kalina|Witold|Iga|Filip|Lidia|Błażej",
    last: "Leśniak|Zając|Wilk|Wróbel|Kruk|Nowak-Żuk|Grzelak|Szpak|Mucha|Wójcik|Pawlak|Baran|Gil|Bąk|Orzeł|Włodarczyk",
    place: "Nurt|Most|Żagiel|Koral|Brzoza|Olcha|Chmura|Warta",
    trade: "Druk|Transport|Finanse|Elektronika|Logistyka|Systemy|Projekt|Serwis",
    forms: ["Sp. z o.o.", "S.A.", "Sp. k.", "s.c."],
    cities: ["Bytom", "Sopot", "Radom", "Łódź"],
    note: "Zwrot otrzymuje",
    sign: "Odbiorca raportu",
    by: "obsługuje",
    via: "przez",
    status: "Czy możemy to otworzyć ponownie?",
    destination: "Punkt odbioru",
    clean: "Ustawienia Sieci",
  },
  de: {
    first:
      "Anke|Moritz|Silke|Jonas|Heike|Björn|Annika|Erik|Katja|Lukas|Maren|Steffen|Inès|Fritz|Gesa|Jürgen",
    last: "Behrens|von Hagen|Römer|Falk|Hübner|Küster|Wolff|Hess|Jäger|Krause|Seifert|Schulz|Koch-Weiß|Franke|Ebert|Keller",
    place: "Berg|Bach|Hafen|Wald|Wiese|Küste|West|Nord",
    trade: "Technik|Druck|Bau|Handel|Versand|Medien|Werkstatt|Maschinen",
    forms: ["GmbH", "KG", "AG", "e.K."],
    cities: ["Dresden", "Kiel", "Bonn", "Köln"],
    note: "Die Erstattung geht an",
    sign: "Bericht für",
    by: "bearbeitet von",
    via: "über",
    status: "Können wir das erneut öffnen?",
    destination: "Abholstelle",
    clean: "Netzwerk Einstellungen",
  },
};

type Locale = Example["locale"];
const pick = (list: string, n: number) => {
  const values = list.split("|");
  return values[n % values.length]!;
};

const street = (locale: Locale, n: number, city: string) => {
  const house = 11 + (n % 140);
  if (locale === "en") return house + " Alderwick Road, " + city + " BS" + ((n % 8) + 1) + " 4QZ";
  if (locale === "pl") return "ul. Brzegowa " + house + "/7, 42-" + (220 + (n % 300)) + " " + city;
  return "Ulmenweg " + house + ", " + (41000 + n) + " " + city;
};

const fields = (locale: Locale, n: number, serial: number) => {
  const l = lexicons[locale];
  const full =
    pick(l.first, n + Math.floor(n / 8) * 5) + " " + pick(l.last, Math.floor(n / 16) + 7 * n);
  let name = full;
  switch (n % 8) {
    case 0:
      name = full.toUpperCase();
      break;
    case 1:
      name = full.toLowerCase();
      break;
    case 2:
      name = full.normalize("NFD");
      break;
    case 3:
      name = full.replace(" ", "   ");
      break;
  }
  const company = pick(l.place, n) + " " + pick(l.trade, Math.floor(n / 8) + 3 * n);
  const suffix = l.forms[Math.floor(n / 4) % 4]!;
  return {
    name,
    upper: full.toUpperCase(),
    spaced: full.toLowerCase().replaceAll(" ", "  "),
    org: n % 3 === 0 ? company : company + " " + suffix,
    address: street(locale, n, l.cities[(n >> 1) % 4]!),
    email: "case." + serial + "@relay.test",
    ip: "10.52." + Math.floor(n / 240) + "." + (1 + (n % 240)),
  };
};

const templates = (locale: Locale, serial: number, round: number) => {
  const l = lexicons[locale];
  const long =
    round % 8 === 0
      ? Array.from({ length: 80 }, (_, i) => "ok page=" + i + " remaining=" + (80 - i)).join("\n") +
        "\n"
      : "";
  return {
    refund: l.note + " {name} " + l.via + " {org}. Ref " + serial,
    footer: "--\n" + l.sign + " {name}\n{org} • {email}\nref " + serial,
    calendar:
      "BEGIN:VEVENT\r\nUID:" +
      serial +
      "\r\nATTENDEE;CN={name}:mailto:{email}\r\nLOCATION:{address}\r\nEND:VEVENT",
    routing: "🔁 " + serial + " " + l.by + " {name}\r\n" + l.destination + " → {address}",
    mention: "[" + serial + "] @ops / {name} (" + l.status + ")\n↪ {upper} · resolved",
    chat: "(" + serial + ") {name} > " + l.status + "\n    ↳ OK",
    failure:
      "QueueTimeout(" +
      serial +
      ") while enqueueing {org}\n  ↳ " +
      l.by +
      " {name}\n  at Jobs.pop (bus.ts:17)",
    graph:
      "mutation { update(ref:" +
      serial +
      ', billingName:"{name}", shippingAddress:"{address}") { ok } }',
    logfmt: "audit.seq=" + serial + ' principal="{name}" merchant="{org}" result=denied',
    envelope: JSON.stringify({
      seq: serial,
      feed: [
        { kind: "notice", body: l.note + " {name}" },
        { kind: "label", body: "{org}" },
      ],
    }),
    event: JSON.stringify({
      event: serial,
      raw: JSON.stringify({ detail: l.sign + " {name}, {org}", target: "{address}" }),
    }),
    patch: JSON.stringify([
      { op: "test", path: "/id", value: serial },
      { op: "replace", path: "/billing/name", value: "{name}" },
      { op: "add", path: "/vendor", value: "{org}" },
    ]),
    markdown:
      "| # | " + l.sign + " | Email |\n|---|---|---|\n| " + serial + " | {name} | {email} |",
    table:
      "COPY recipients (ref, recipient_name, postal_address) FROM stdin;\n" +
      serial +
      "\t{name}\t{address}\n\\.",
    markup:
      '<entry n="' +
      serial +
      '"><b>' +
      l.destination +
      "</b> <span>{address}</span><small>{org}</small></entry>",
    request:
      "PUT /v3/cart/" +
      serial +
      " HTTP/1.1\r\nForwarded: for={ip}\r\nX-Billed-To: {name}\r\nX-Reply: {email}",
    console:
      "[db " +
      serial +
      "] INSERT INTO batch (account_holder, company, destination) VALUES ('{name}', '{org}', '{address}');",
    batch: l.sign + " {name}\n" + long + "batch #" + serial + " done\n" + l.by + " {name}",
    cleanMenu:
      l.clean +
      " > " +
      ["Advanced Mode", "Feature Flags", "Connection Pool", "Debug Info"][round % 4] +
      " #" +
      serial,
    cleanEvent: JSON.stringify({
      task: serial,
      category: l.clean,
      action: ["Install Package", "Clear Cache", "Resolve Conflict", "Merge Branch"][round % 4],
    }),
    cleanDialog: "[" + serial + "] " + l.clean + ": " + l.status + "\nService Desk: OK",
    cleanError:
      "[build " +
      serial +
      "] " +
      ["No Such File", "Permission Denied", "Service Unreachable", "Invalid Input"][round % 4] +
      "\n    at Parser.read (tools/parser.ts:27:4)",
    cleanDb: "SELECT COUNT(*) FROM job_history WHERE job_id = " + serial + " AND state = 'READY';",
    cleanHeader:
      "HTTP/1.1 503 Service Unavailable\r\nContent-Type: text/plain\r\nX-Job-Number: " +
      serial +
      "\r\nVary: Accept-Encoding",
  };
};

// Rotate spelling variants across families. Vary both given name and surname
// independently of the capitalization cycle.
export const comparisonCases = () => {
  const cases: Example[] = [];
  let serial = 830000;
  for (const locale of ["en", "pl", "de"] as const) {
    for (let round = 0; round < 32; round++) {
      for (const [index, [format, template]] of Object.entries(
        templates(locale, serial++, round),
      ).entries()) {
        const n = round * 29 + index * 43;
        const values = fields(locale, n, serial + cases.length);
        const id = [locale, format, round].join("/");
        cases.push({ id, format, locale, ...render(template, values) });
      }
    }
  }
  return cases;
};
