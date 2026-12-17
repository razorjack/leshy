import { createHash } from "node:crypto";
import { render } from "../benchmark/corpus.ts";
import type { Case, Templates } from "../climb/data.ts";

const finalTemplates: Templates = (locale, serial) => {
  const [delivered, failed, updated] = {
    en: ["Handed over to", "Could not notify", "amended the entry for"],
    de: ["Übergeben an", "Benachrichtigung fehlgeschlagen", "änderte den Eintrag für"],
    pl: ["Przekazano", "Nie udało się powiadomić", "poprawia wpis dla"],
  }[locale] as [string, string, string];
  const ticket = "T-" + serial;
  return {
    handover: ticket + " ⟩ " + delivered + " {name} via {org}, {address}.",
    warning: "⚠️ " + failed + " «{name}» (" + ticket + ")\n    retry → {email}",
    review: "commit " + ticket + "\nReviewed-by: {name} <{email}>\nCo-signed: {org}",
    print: ticket + "\f{org}\r\n℅ {name}\r\n{address}",
    report: JSON.stringify({ ticket, history: [{ comment: "{name} " + updated + " {org}." }] }),
    card: "BEGIN:VCARD\r\nUID:" + ticket + "\r\nFN:{name}\r\nORG:{org}\r\nEND:VCARD",
    assertion: "AssertionError [" + ticket + "]\nexpected: <{name}>\nreceived: <{upper}>",
    params: ticket + ' => [[:delegate, "{name}"], [:location, "{address}"]]',
    cell: "|| " + ticket + " || {org} || [~{name}] || {email} ||",
    note: "/* " + ticket + " */ " + delivered + " {name}.\n// " + failed + " {name}",
    list: "recipients." + ticket + '[0] = "{name}";\nrecipients.' + ticket + '[1] = "{email}";',
    escaped: JSON.stringify({ ticket, body: failed + ' "{name}" ({org})' }),
    cleanTrace: "Span End | " + ticket + " | Write Timeout | Local Queue",
    cleanHelp: "[" + ticket + "] <button title='Restore Defaults'>Start Over</button>",
    cleanArgs: "make check TASK=" + ticket + " TARGET='Release Notes'",
    cleanReview:
      "commit " + ticket + "\nReviewed-by: Continuous Integration\nStatus: Changes Requested",
  };
};

const values = (seed: number, index: number) => {
  const bytes = createHash("sha256")
    .update(seed + "/" + index)
    .digest();
  const pick = (options: string, position: number) => {
    const words = options.split("|");
    return words[bytes[position]! % words.length]!;
  };
  const full =
    pick(
      "Naïma|Giedrė|Daisuke|Małgorzata|Kofi|Leïla|Tobias|Renée|Úna|Ariane|Saeed|Jörg|Lucía|Tenzin|Việt|Ivo",
      0,
    ) +
    " " +
    pick(
      "O’Hara|Piekarski|García Soto|van der Laan|Järvinen|Takahashi|Müllner|Adebayo|Šarić|Łoziński|Németh|Ferreira|El Khouri|Pavlović|Singh|Kowalczyk",
      1,
    );
  const variants = [
    full,
    full.toUpperCase(),
    full.toLowerCase(),
    full.normalize("NFD"),
    full.replaceAll(" ", "  "),
    full.replaceAll(" ", "\u00a0"),
  ];
  const org =
    pick("Fjordline|Błękitny|Wolkenwald|Redhaven|Tannenblick|Windmere|Lumenford|Zielony Brzeg", 3) +
    " " +
    pick("Atelier|Kurier|Sensors|Bau KG|Studios|Agencja|Handel|Forest Ltd", 4);
  const address =
    pick("Hainufer|Rybna|Willowmere Ave|Słoneczny Zakątek|Westhafenweg|Juniper Court", 5) +
    " " +
    (1 + bytes[6]!) +
    ", " +
    pick("Kiel|Sopot|Bristol|Dortmund|Lublin|Oxford", 7);
  return {
    name: variants[bytes[2]! % variants.length]!,
    upper: full.toUpperCase(),
    spaced: full,
    org,
    address,
    email: "notice." + seed + "." + index + "@dispatch.test",
    ip: "",
  };
};

export const finalCases = (seed: number) => {
  const rows: Case[] = [];
  for (const locale of ["en", "pl", "de"] as const) {
    for (let i = 0; i < 32; i++) {
      const serial = seed + rows.length;
      for (const [format, template] of Object.entries(finalTemplates(locale, serial))) {
        const id = ["independent", locale, i, format].join("/");
        rows.push({ id, format, ...render(template, values(seed, rows.length)) });
      }
    }
  }
  return rows;
};
