import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: {
    person: [
      "Éva Balogh",
      "Lucía Vélez",
      "José Dias",
      "Lukáš Benda",
      "Agnès Petit",
      "Ján Hájek",
      "Mārtiņš Ozols",
      "Roos Hermès",
      "León Vidal",
      "Nóra Kovács",
      "Tú Nguyễn",
      "Žan Vidmar",
      "Åse Sørensen",
      "Şule Deniz",
      "Júlia Cruz",
      "Martí Valls",
      "María Patiño",
      "Mélanie Noël",
      "Piotr Dąbek",
      "Rūta Kalniņa",
      "Adéla Kovářová",
      "Šime Morić",
      "Alma Jurić",
      "Aylin Güneş",
    ],
    org: [
      "Café Rouge",
      "Północ Studio",
      "Fábrica Nueva",
      "Élan Vert",
      "Völk Media",
      "Société Nord",
      "Étoile Groupe",
      "Réseau Azur",
      "Ríos Diseño",
      "Müller Technik",
      "Bosque Frío",
      "Arbre Doré",
    ],
    control: [
      "Tâche terminée",
      "Copia de seguridad automática",
      "Aktualisierung verfügbar",
      "Podgląd wydruku",
      "Données reçues",
      "Conexión perdida",
      "Übertragung fehlgeschlagen",
      "Żądanie odrzucone",
      "Resolução automática",
      "Mise à jour",
      "Clé publique",
      "Löschen bestätigen",
    ],
  },
  confirm: {
    person: [
      "Émile Borel",
      "Inés Méndez",
      "Raúl Torres",
      "Jiří Procházka",
      "Zoé Marchal",
      "Táňa Veselá",
      "Kārlis Bērziņš",
      "Linnea Lindén",
      "Tomás Bosch",
      "Ágnes Horváth",
      "Hà Trần",
      "Božena Vrba",
      "Åke Ström",
      "İpek Özkan",
      "João Abreu",
      "André Pontes",
      "Álvaro Durán",
      "Chloé Renard",
      "Rafał Wiśnia",
      "Eglė Morkūnė",
      "Pavlína Dušková",
      "Krešo Matić",
      "Noa Simić",
      "Nehir Çelik",
    ],
    org: [
      "Café Jaune",
      "Ogród Studio",
      "Gráfica Norte",
      "Château Blanc",
      "Grün Verlag",
      "Société Est",
      "Équipe Indigo",
      "Crédit Argent",
      "Rodríguez Diseño",
      "Kühn Technik",
      "Océano Azul",
      "Soleil Doré",
    ],
    control: [
      "Durée estimée",
      "Sesión caducada",
      "Gerät verbunden",
      "Usuń element",
      "Requête envoyée",
      "Archivo vacío",
      "Geänderte Einstellungen",
      "Wybór języka",
      "Operação cancelada",
      "Mot de passe oublié",
      "Paramètres avancés",
      "Einträge prüfen",
    ],
  },
};

const frames = {
  explore: {
    turn: "11:24:30 @: retry",
    argument: 'notify("active", "@", 7)',
    record: '{"value":"@","status":200}',
    table: 'id,description,count\n21,"@",5',
    directory: "ENTRY: @\nVERSION: 42",
    patch: "- pending\n+ @",
    markup: "<item>@</item>",
    brackets: "▶ received (@) #1",
    route: "Review → @",
    mail: "Re: @\r\nPriority: normal",
    failure: "Unhandled exception: @",
    trace: "🪵 TRACE\n@ | seq=142",
  },
  confirm: {
    turn: "[07:17] @: ready",
    argument: 'audit("@", 29, false)',
    record: '{"task":{"summary":"@","active":true}}',
    table: "ref;title;result\r\n44;@;OK",
    directory: "START\r\n- @\r\nEND",
    patch: '- name: "@"\n+ name: "pending"',
    markup: '<entry summary="@" />',
    brackets: "✓ updated [@] (31)",
    route: "@ ← accepted",
    mail: "Subject: @\r\nDate: Wed",
    failure: "Invalid argument (@)",
    trace: "📂 DEBUG | @\nstatus=ok",
  },
};

type Split = keyof typeof frames;

const spellings = (phrase: string) => [phrase, phrase.toLowerCase(), phrase.toUpperCase()];

export const canonicalCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [kind, phrases] of Object.entries(vocabulary[split])) {
    for (const [index, phrase] of phrases.entries()) {
      for (const [style, text] of spellings(phrase).entries()) {
        for (const [format, frame] of Object.entries(frames[split])) {
          const start = frame.indexOf("@");
          for (const form of ["NFC", "NFD"]) {
            const id = [split, kind, index, style, format, form].join("/");
            const value = text.normalize(form);
            const end = start + value.length;
            const input = frame.replace("@", value);
            const row: PrecisionCase = { input, id, format, gold: [], controls: [] };
            if (kind === "control") row.controls.push({ start, end });
            else row.gold.push({ start, end, type: kind });
            rows.push(row);
          }
        }
      }
    }
  }
  return rows;
};
