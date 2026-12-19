import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: [
    "Connection established|Connection closed|Backup started|Backup finished|Login failed|File uploaded",
    "Połączenie nawiązane|Połączenie zamknięte|Rozpoczęto pobieranie|Zakończono pobieranie|Logowanie nieudane|Plik wysłany",
    "Verbindung hergestellt|Verbindung geschlossen|Sicherung gestartet|Sicherung beendet|Anmeldung fehlgeschlagen|Datei hochgeladen",
    "Connexion établie|Connexion fermée|Sauvegarde démarrée|Sauvegarde terminée|Connexion refusée|Fichier envoyé",
    "Conexión establecida|Conexión cerrada|Descarga iniciada|Descarga finalizada|Inicio de sesión fallido|Archivo enviado",
    "Connessione stabilita|Connessione chiusa|Backup avviato|Backup terminato|Accesso fallito|File inviato",
    "Conexão estabelecida|Conexão encerrada|Download iniciado|Download finalizado|Acesso negado|Arquivo enviado",
  ],
  confirm: [
    "Session started|Transfer interrupted|Upload finished|Connection refused|Access granted|Data received",
    "Sesja rozpoczęta|Przerwano pobieranie|Przesyłanie zakończone|Odrzucono połączenie|Przyznano dostęp|Odebrano dane",
    "Sitzung gestartet|Download unterbrochen|Upload beendet|Verbindung verweigert|Zugriff gewährt|Daten empfangen",
    "Session démarrée|Téléchargement interrompu|Transfert terminé|Connexion rejetée|Accès autorisé|Données reçues",
    "Sesión iniciada|Descarga interrumpida|Transferencia finalizada|Conexión rechazada|Acceso concedido|Datos recibidos",
    "Sessione avviata|Download interrotto|Trasferimento terminato|Connessione rifiutata|Accesso consentito|Dati ricevuti",
    "Sessão iniciada|Download interrompido|Transferência finalizada|Conexão recusada|Acesso permitido|Dados recebidos",
  ],
};

type Split = keyof typeof vocabulary;

const clocks = {
  explore: {
    short: "07:43 ",
    fraction: "[14:52:01.123] ",
    date: "2026-03-17 01:45:36 ",
    iso: "2026-07-26T14:50:48.278Z ",
    offset: "[2026-04-12T18:35:12+02:00] ",
    level: "07:43:15 INFO ",
  },
  confirm: {
    short: "[16:08:42] ",
    fraction: "05:32:18,842 ",
    date: "[2025-11-26 20:33:59] ",
    iso: "2025-11-27T23:12:06Z ",
    offset: "2025-02-26T08:18:01.194-05:00 ",
    level: "[02:51:09] WARN ",
  },
};

const names = {
  explore: ["Nina Dina René Leo Noah Julia", "Price Novak Wolff Noël Díaz Riva Reis"],
  confirm: ["Clara Adam Vera Sonia Omar Lucas", "Green Urban Sommer Martin Vidal Conti Cruz"],
} as const;

const variants = (label: string, person: string, detail: string) => [
  { head: label, body: detail },
  { head: label, body: detail + " (attempt 2)" },
  { head: label, body: 'full_name="' + person + '"', adjacent: true },
  { head: person, body: detail, speaker: true },
  { head: person, body: label, speaker: true },
  { head: label, body: detail, company: label },
  { head: label, body: detail, company: label.normalize("NFC").toLowerCase() + " GmbH" },
  { head: label, body: detail + "\r\nSupport: checking" },
];

const examples = (split: Split, locale: number, item: number, caps: boolean) => {
  const phrase = vocabulary[split][locale]!.split("|")[item]!;
  const [first, last] = names[split];
  const name = first.split(" ")[item] + " " + last.split(" ")[locale];
  const style = (text: string) => (caps ? text.toUpperCase().normalize("NFD") : text);
  const person = style(name);
  const detail = split === "explore" ? "retry" : "skipped";
  const rows: PrecisionCase[] = [];
  for (const [format, prefix] of Object.entries(clocks[split])) {
    for (const [i, entry] of variants(style(phrase), person, detail).entries()) {
      const line = prefix + entry.head + ": " + entry.body;
      const input = entry.company ? line + '\ncompany="' + entry.company + '"' : line;
      const heading = { start: prefix.length, end: prefix.length + entry.head.length };
      const gold = [];
      const controls = [];
      if (entry.company) {
        gold.push({ ...heading, type: "org" });
        const start = input.lastIndexOf(entry.company);
        gold.push({ start, end: start + entry.company.length, type: "org" });
      } else if (entry.speaker) gold.push({ ...heading, type: "person" });
      else controls.push(heading);
      if (entry.adjacent) {
        const start = input.lastIndexOf(person);
        gold.push({ start, end: start + person.length, type: "person" });
      }
      const id = [split, locale, item, Number(caps), format, i].join("/");
      rows.push({ id, input, format, gold, controls });
    }
  }
  return rows;
};

export const timelineCases = (split: Split) => {
  const cases: PrecisionCase[] = [];
  for (const locale of vocabulary[split].keys())
    for (let item = 0; item < 6; item++)
      for (const caps of [false, true]) cases.push(...examples(split, locale, item, caps));
  return cases;
};
