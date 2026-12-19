import type { PrecisionCase } from "./precision.ts";

// Shared wording across splits isolates generalization across surrounding
// formats. A legal suffix turns the same status into a company name.
const messages = {
  en: "Review required|Approval required|Access denied|Permission denied|Request failed|Session expired|Invalid request|Connection refused|Payment pending|File not found|Service unavailable|Authentication required",
  pl: "Wymagana kontrola|Wymagana weryfikacja|Odmowa dostępu|Brak uprawnień|Żądanie nie powiodło się|Sesja wygasła|Nieprawidłowe żądanie|Odmowa połączenia|Płatność oczekująca|Nie znaleziono pliku|Usługa niedostępna|Wymagane uwierzytelnienie",
  de: "Prüfung erforderlich|Genehmigung erforderlich|Zugriff verweigert|Keine Berechtigung|Anfrage fehlgeschlagen|Sitzung abgelaufen|Ungültige Anfrage|Verbindung abgelehnt|Zahlung ausstehend|Datei nicht gefunden|Dienst nicht verfügbar|Anmeldung erforderlich",
  es: "Revisión necesaria|Aprobación requerida|Acceso denegado|Permiso denegado|Solicitud fallida|Sesión caducada|Solicitud incorrecta|Conexión rechazada|Pago pendiente|Archivo no encontrado|Servicio no disponible|Autenticación requerida",
  fr: "Vérification requise|Approbation requise|Accès refusé|Permission refusée|Échec de la requête|Session expirée|Requête invalide|Connexion refusée|Paiement en attente|Fichier introuvable|Service indisponible|Authentification requise",
  it: "Verifica necessaria|Approvazione richiesta|Accesso negato|Permesso negato|Richiesta non riuscita|Sessione scaduta|Richiesta non valida|Connessione rifiutata|Pagamento in sospeso|File non trovato|Servizio non disponibile|Autenticazione richiesta",
};

const layouts = {
  explore: {
    diff: "@@ -4,1 +4,1 @@\n- pending\n+ $V",
    spec: "FAIL view.spec.ts > should render $V",
    log: "WARN worker: $V",
    object: '{"status":"$V","code":402}',
    error: "RuntimeError: $V\n    at handler (task.js:7:2)",
    argument: 'showWarning("$V")',
    patch: 'alert.value = "$V"',
    transcript: "[08:17] Bot: $V",
    csv: "id;status;result\n6;$V;failed",
    ui: '<span class="error">$V</span>',
  },
  confirm: {
    snapshot: '- Received  + Expected\r\n+   "$V"',
    assertion: 'test output\n  Expected: "$V"\n  Received: null',
    notice: "[trace] NOTICE $V.",
    encoded: JSON.stringify({ error: JSON.stringify({ message: "$V" }) }),
    trace: "Error #19 ($V)\nCaused by: invalid response",
    toast: "notify(305, '$V', false)",
    change: "set status = '$V' where id = 4",
    chat: "<system> $V\n<bot> retry?",
    table: 'result,description\r\nE11,"$V"',
    form: '<button aria-label="$V" disabled />',
  },
};
type Split = keyof typeof layouts;
const names = {
  explore: [
    "Jan Nowak",
    "Mara Stone",
    "Ada Silva",
    "Ellen Richter",
    "Ali Öz",
    "Quinn Hunter",
    "Naomi Rose",
    "Chloé Bernard",
    "Paolo Gallo",
    "Marta León",
    "Will Page",
    "Андрій Коваль",
  ],
  confirm: [
    "Maya Frost",
    "Eli Moss",
    "Ravi Rao",
    "Lina Kühn",
    "Robin Li",
    "Sami Kaya",
    "Lucia Ferri",
    "Ania Jurczyk",
    "Esteban Ríos",
    "Aïcha Duval",
    "Sofia Berg",
    "周 晨",
  ],
};

interface Slot {
  value: string;
  type: string;
  companion?: string;
}
const variants = (split: Split, status: string, name: string): Slot[] => {
  const alert = { value: status, type: "control" };
  const person = { value: name, type: "person" };
  const company = { value: status + " GmbH", type: "org" };
  const companion = split === "explore" ? ' | actor="' + name + '"' : "\r\nreported by " + name;
  return [alert, person, company, { ...alert, companion }, { ...company, companion }];
};

const context = (serial: number, style: number) => {
  if (style === 0) return "";
  if (style === 1) return "event=" + serial + "\n";
  const lines = serial % 5 === 0 ? 48 : 4;
  return Array.from(
    { length: lines },
    (_, i) => "DEBUG read block=" + i + " retry=false elapsed=" + (i + serial) + "ms\r\n",
  ).join("");
};

export const statusCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [language, translations] of Object.entries(messages)) {
    for (const [index, phrase] of translations.split("|").entries()) {
      const first = names[split][index]!.split(" ")[0]!;
      const languageIndex = Object.keys(messages).indexOf(language);
      const last = names[split][(index + languageIndex) % names[split].length]!.split(" ")[1]!;
      const name = first + " " + last;
      for (const [format, template] of Object.entries(layouts[split])) {
        for (const [style, status] of [
          phrase,
          phrase.toUpperCase(),
          phrase.normalize("NFD"),
        ].entries()) {
          const prefix = context(index + 10, style);
          const start = prefix.length + template.indexOf("$V");
          for (const [variant, slot] of variants(split, status, name).entries()) {
            const id = [split, language, format, index, style, variant].join("/");
            const input = prefix + template.replace("$V", slot.value);
            const row: PrecisionCase = { input, id, format, gold: [], controls: [] };
            const span = { start, end: start + slot.value.length };
            if (slot.type === "control") row.controls.push(span);
            else row.gold.push({ ...span, type: slot.type });
            if (slot.companion) {
              row.input += slot.companion;
              const position = row.input.lastIndexOf(name);
              row.gold.push({ type: "person", start: position, end: position + name.length });
            }
            rows.push(row);
          }
        }
      }
    }
  }
  return rows;
};
