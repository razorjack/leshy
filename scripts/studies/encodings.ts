import type { Case } from "../climb/data.ts";

const names = [
  "Alina Vu",
  "Γεωργία Νάκου",
  "Șerban Enache",
  "Özlem Güneş",
  "Tomás Vilar",
  "Даша Мирна",
  "Zehra Işık",
  "Ján Kováč",
  "Rita  Abreu",
  "Ada O'Hara",
  "Mikołaj Śliwa",
  "Mia O’Sullivan",
  "Ruža Pešić",
  "Zoë Mertens",
  "Alexei Petrov",
  "Ravi Nair",
  "Ana de Campos",
  "Luc van Zee",
  "Vera Berg",
  "Kenzo Satō",
  "아라 김",
  "安 俊",
  "سامي طه",
  "लीला कुमार",
];
const controls = [
  "Build Agent",
  "Job Queue",
  "Server Error",
  "Technical Support",
  "System Administrator",
  "Release Manager",
  "On Call",
  "Unassigned",
  "Auto Save",
  "Customer Service",
  "Access Denied",
  "Login Screen",
  "Admin Console",
  "Read Only",
  "Browser Settings",
  "File History",
  "Import - Export",
  "Default View",
  "Media Player",
  "Retry Later",
  "Mobile Layout",
  "Export File",
  "Agent Status",
  "Runtime Options",
];
const companies = [
  "Northgate LLC",
  "Kohl & Co. KG",
  "Sierra S.A.",
  "Rønn & Näs AB",
  "Sørby A/S",
  "Jaya+Mira Ltd.",
  "Kłos Sp. z o.o.",
  "Álamo S.L.",
  "Moss, Stone and Grey",
  "岩倉 商事",
  "L'Arc SARL",
  "Čáp s.r.o.",
];

interface Wire {
  encode: (value: string) => string;
  decode: (value: string) => string;
}
const identity = (text: string) => text;
const jsonString = (text: string) => JSON.stringify(text).slice(1, -1);
const unquote = (text: string): string => JSON.parse('"' + text + '"');
const form = (value: string) => new URLSearchParams({ v: value }).toString().slice(2);
const unform = (text: string) => decodeURIComponent(text.replaceAll("+", " "));
const html = (text: string) => Array.from(text, (c) => "&#" + c.codePointAt(0) + ";").join("");
const unhtml = (text: string) =>
  text.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
const unicode = (value: string) =>
  value
    .split("")
    .map((c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))
    .join("");

const formats = {
  json: { encode: jsonString, decode: unquote },
  unicode: { encode: unicode, decode: unquote },
  nested: {
    encode: (text) => jsonString(jsonString(text)),
    decode: (text) => unquote(unquote(text)),
  },
  nestedUnicode: {
    encode: (text) => jsonString(unicode(text)),
    decode: (text) => unquote(unquote(text)),
  },
  decimal: { encode: html, decode: unhtml },
  query: { encode: encodeURIComponent, decode: decodeURIComponent },
  form: { encode: form, decode: unform },
  formInJson: { encode: form, decode: unform },
  doublePercent: {
    encode: (text) => encodeURIComponent(encodeURIComponent(text)),
    decode: (text) => decodeURIComponent(decodeURIComponent(text)),
  },
  percentJson: { encode: encodeURIComponent, decode: decodeURIComponent },
  quoted: { encode: identity, decode: identity },
} satisfies Record<string, Wire>;
type Format = keyof typeof formats;
const layout = (format: Format, key: string) => {
  const json = JSON.stringify({ event: "update", [key]: "@@", ok: true });
  const query = "mode=sync&" + key + "=@@&state=sent";
  switch (format) {
    case "nested":
    case "nestedUnicode":
      return JSON.stringify({ body: json });
    case "percentJson":
      return encodeURIComponent(json);
    case "query":
    case "form":
    case "doublePercent":
      return query;
    case "formInJson":
      return JSON.stringify({ body: query });
    case "quoted":
      return "mode=sync " + key + '="@@" state=sent';
    default:
      return json;
  }
};

export interface Encoded extends Case {
  format: Format;
  value: string;
  prefix: string;
  suffix: string;
  kind: string;
}

export const readValue = (row: Encoded, input: string) => {
  const { prefix, suffix, format } = row;
  if (!input.startsWith(prefix) || !input.endsWith(suffix)) return undefined;
  const raw = input.slice(prefix.length, input.length - suffix.length);
  try {
    if (
      format === "form" ||
      format === "query" ||
      format === "doublePercent" ||
      format === "formInJson"
    ) {
      if (raw.includes("&") || raw.includes("#")) return undefined;
    }
    if (format === "percentJson") JSON.parse(decodeURIComponent(input));
    if (format === "formInJson") JSON.parse(input);
    if (format === "nested" || format === "nestedUnicode") JSON.parse(JSON.parse(input).body);
    return formats[format].decode(raw);
  } catch {
    return undefined;
  }
};

export const encodingProbes = (): Encoded[] => {
  const rows: Encoded[] = [];
  for (const [index, name] of names.entries()) {
    for (const [style, person] of [name, name.toLowerCase(), name.toUpperCase()].entries()) {
      const literal = controls[index]!;
      const label = [literal, literal.toLowerCase(), literal.toUpperCase()][style]!;
      for (const [kind, key, value] of [
        ["person", "reviewer", person],
        ["personal", "full_name", person],
        ["company", "company", companies[index % companies.length]!],
        ["email", "email", "desk" + index + "+case" + style + "@example.test"],
        ["control", "label", label],
      ] as const) {
        for (const format of Object.keys(formats) as Format[]) {
          const marker = format === "percentJson" ? "%40%40" : "@@";
          const [prefix, suffix] = layout(format, key).split(marker);
          if (!prefix || !suffix) throw new Error("Missing marker");
          const text = formats[format].encode(value);
          const input = prefix + text + suffix;
          const start = prefix.length;
          const types = { person: "person", personal: "person", email: "email", company: "org" };
          const gold =
            kind === "control" ? [] : [{ type: types[kind], start, end: start + text.length }];
          const id = [index, style, kind, format].join("/");
          rows.push({ id, input, format, gold, prefix, suffix, kind, value });
        }
      }
    }
  }
  return rows;
};
