import type { PrecisionCase } from "./precision.ts";

// Names, labels and action continuations share a position, not a locale.
// Each arm includes at least one canonically decomposable character.
export const accentExamples = {
  development: [
    ["Élodie Hervé", "Accès Refusé", "déconnectée"],
    ["Álvaro Núñez", "Sesión Cerrada", "salió"],
    ["Jürgen Böhm", "Gerät Gesperrt", "antwortet"],
    ["Mátyás Farkas", "Hálózati Hiba", "kilépett"],
    ["Zdeněk Bílý", "Neplatný Formát", "čeká"],
    ["Iñaki León", "Conexión Fallida", "respondió"],
    ["Tõnu Mägi", "Võrk Puudub", "lahkus"],
    ["Gösta Lind", "Åtkomst Nekad", "anslöt"],
    ["Kārlis Balodis", "Kļūdas Kods", "atbildēja"],
    ["Kęstutis Žukas", "Prieiga Uždrausta", "prisijungė"],
    ["Noémie Rivière", "Réponse Invalide", "écrit"],
    ["Sławomir Król", "Dostęp Zabroniony", "wrócił"],
    ["Şebnem Çelik", "Bağlantı Koptu", "ayrıldı"],
    ["Đức Trần", "Lỗi Mạng", "thoát"],
    ["Håkon Nygård", "Feil Pålogging", "svarte"],
    ["Ólafur Jónsson", "Ógild Beiðni", "svaraði"],
  ],
  transfer: [
    ["Bérénice Dupré", "Délai Dépassé", "arrivée"],
    ["Mónica Ibáñez", "Petición Inválida", "escribió"],
    ["Günther Weiß", "Übertragung Beendet", "wartet"],
    ["László Tóth", "Hibás Kérés", "várakozik"],
    ["Václav Černý", "Přístup Odepřen", "odpověděl"],
    ["Úrsula Márquez", "Página Vacía", "entró"],
    ["Ülle Pärn", "Töö Lõpetatud", "liitus"],
    ["Åsa Sjöberg", "Överföring Avbruten", "väntar"],
    ["Jānis Liepiņš", "Piekļuve Liegta", "aizgāja"],
    ["Rūta Petrauskaitė", "Ryšys Nutrūko", "išėjo"],
    ["Maëlle Gérard", "Données Absentes", "répond"],
    ["Józef Górski", "Błąd Połączenia", "dołączył"],
    ["Gökçe Şahin", "İşlem Başarısız", "katıldı"],
    ["Thảo Đỗ", "Mất Kết Nối", "trả lời"],
    ["Bjørn Våge", "Tilgang Avslått", "pålogget"],
    ["Sigríður Pétursdóttir", "Röng Slóð", "hætti"],
  ],
} as const;

const layouts = {
  banner: "== @ ==\nstate=active",
  alert: "⚠ @ | attempt=4",
  row: '42;"@";retry',
  option: '<option id="3">@</option>',
  thread: "09:24:11 @: retry",
  source: 'source="@"; version=2',
  change: "- none\n+ @",
  console: "notify('@', 14)",
  issue: "Ticket 77 / @ / closed",
  block: "Status\r\n  • @\r\n  • pending",
  description: "INFO [@] starting job",
  tree: "└── @ (2)",
};

type Split = keyof typeof accentExamples;
type Example = (typeof accentExamples)[Split][number];
const spelling = (value: string, style: number) => {
  if (style === 1) return value.toLowerCase();
  if (style === 2) return value.toUpperCase();
  return value;
};

const render = (example: Example, style: number, form: "NFC" | "NFD") => {
  const [name, label, action] = example;
  const person = spelling(name, style).normalize(form);
  const first = person.split(" ")[0]!;
  const declaration = 'full_name="' + name.normalize(form === "NFD" ? "NFC" : "NFD") + '"';
  return [
    { role: "person", value: person, mark: person, declaration: "" },
    { role: "status", value: spelling(label, style).normalize(form), mark: "", declaration: "" },
    {
      role: "action",
      value: first + " " + spelling(action, style).normalize(form),
      mark: first,
      declaration: "",
    },
    { role: "repeat", value: person, mark: person, declaration },
  ];
};

const records = (example: Example, index: number, split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [layout, template] of Object.entries(layouts)) {
    const start = template.indexOf("@");
    for (const style of [0, 1, 2]) {
      for (const form of ["NFC", "NFD"] as const) {
        for (const { role, value, mark, declaration } of render(example, style, form)) {
          const id = [split, index, layout, style, form, role].join("/");
          const line = template.replace("@", value);
          const input = declaration ? line + "\n" + declaration : line;
          const end = start + mark.length;
          const gold = mark ? [{ start, end, type: "person" }] : [];
          if (declaration)
            gold.push({
              start: line.length + 1 + 'full_name="'.length,
              end: input.length - 1,
              type: "person",
            });
          const controls = role === "action" ? [{ start: end + 1, end: start + value.length }] : [];
          rows.push({ id, input, format: layout, gold, controls });
        }
      }
    }
  }
  return rows;
};

export const accentCases = (split: Split) =>
  accentExamples[split].flatMap((example, index) => records(example, index, split));
