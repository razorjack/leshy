import type { Span } from "../types.ts";
import type { Range } from "./ranges.ts";

// Fixed feedback from a program. Only try the phrase grammar at a
// message boundary, never on a substring of a longer name.
const PREFIX =
  /(?:^[ \t]*[+-][ \t]+|\b(?:status|alert|warning|error|message|notice|result|expected|received|reason|detail|aria-label|\w{1,48}(?:Error|Exception)|(?:alert|toast)\.value)["']?[ \t]*[:=][ \t]*|\b(?:renders?|shows?|displays?|notify|showWarning|showError|alert|toast)[ (]+|\b(?:ERROR|WARN|INFO|NOTICE|DEBUG)[ \t]+(?:[\w.-]+:[ \t]+)?|\b(?:Bot|System):[ \t]+|[;>])["']?/gim;
const MESSAGE =
  /^\p{L}[\p{L}\p{M}]{0,40}(?:[ \t]{1,6}[\p{L}\p{M}]{1,40}){1,4}(?=["',;)<|}\]\r\n]|[.!?](?:\s|$)|[ \t]+\||$)/u;

const STATUS = [
  /^(?:access|permission|authentication|authorization|approval|review|verification|validation|login|connection|payment|session|operation|request|service|resource) (?:required|needed|pending|expired|refused|denied|blocked|unavailable|failed|rejected|forbidden|disabled)$/i,
  /^(?:invalid (?:request|credentials|token|password)|(?:file|page|resource|user) not found)$/i,
  /^(?:wymagan[aye] (?:kontrola|akceptacja|weryfikacja|potwierdzenie|uwierzytelnienie|zatwierdzenie|logowanie|autoryzacja|zgoda|hasło|przegląd)|odmowa (?:dostępu|połączenia)|brak (?:dostępu|uprawnień|połączenia)|(?:sesja|płatność|usługa) (?:wygasła|oczekująca|niedostępna|odrzucona))$/i,
  /^(?:nieprawidłow[aye] (?:hasło|żądanie|token|adres)|nie znaleziono (?:pliku|strony|użytkownika)|(?:żądanie|logowanie) nie powiodło się)$/i,
  /^(?:(?:prüfung|bestätigung|genehmigung|anmeldung|authentifizierung|freigabe|verifizierung) erforderlich|(?:zugriff|anfrage|verbindung|sitzung|zahlung|anmeldung|dienst) (?:verweigert|fehlgeschlagen|abgelaufen|abgelehnt|ausstehend|nicht verfügbar)|keine berechtigung|ungültige anfrage|datei nicht gefunden)$/i,
  /^(?:(?:acceso|permiso|servicio|pago|revisión|aprobación|sesión|solicitud|conexión|autenticación|verificación) (?:requerid[oa]|necesari[oa]|denegad[oa]|pendiente|caducad[oa]|fallid[oa]|rechazad[oa]|incorrect[oa]|no disponible)|archivo no encontrado)$/i,
  /^(?:(?:accès|permission|service|paiement|vérification|approbation|session|requête|connexion|authentification|fichier) (?:requise?|refusée?|expirée?|invalide|indisponible|introuvable|en attente)|échec de la (?:requête|connexion))$/i,
  /^(?:accesso|permesso|servizio|pagamento|verifica|approvazione|sessione|richiesta|connessione|autenticazione|file) (?:richiest[oa]|necessari[oa]|negat[oa]|scadut[oa]|rifiutat[oa]|non disponibile|non riuscit[oa]|non valid[oa]|non trovat[oa]|in sospeso)$/i,
];

export const statusRanges = (input: string): Range[] => {
  const ranges: Range[] = [];
  for (const match of input.matchAll(PREFIX)) {
    const start = match.index + match[0].length;
    const message = MESSAGE.exec(input.slice(start, start + 128))?.[0];
    if (!message || message.length > 96) continue;
    const value = message.normalize("NFC").replace(/[ \t]+/g, " ");
    if (STATUS.some((pattern) => pattern.test(value)))
      ranges.push({ start, end: start + message.length });
  }
  return ranges;
};

// Fixed operation outcomes and progress messages. Require both the
// operation and its result, never a single noun such as "Download".
const PROGRESS = [
  /^(?:task|job|operation|request|connection|network|session|update|transfer|download|upload|backup|import|export|installation|payment) (?:error|complete|completed|available|failed|cancelled|canceled|lost|pending|interrupted|rejected)$/i,
  /^(?:błąd (?:sieci|połączenia|pobierania|zapisu)|utracono (?:połączenie|sesję)|(?:pobieranie|zadanie|żądanie|operacja|aktualizacja|przesyłanie) (?:zakończon[ae]|odrzucon[ae]|anulowan[ae])|dostępna aktualizacja|kopia zapasowa)$/i,
  /^(?:(?:verbindung|download|upload|sicherung|übertragung|aktualisierung|vorgang|aufgabe|installation) (?:abgeschlossen|abgebrochen|fehlgeschlagen|verfügbar|verloren)|(?:daten|datei|nachricht) empfangen)$/i,
  /^(?:(?:tâche|opération|session|connexion|transfert|téléchargement|sauvegarde) (?:terminée?|annulée?|perdue?|échouée?|automatique)|fichiers reçus|données reçues|mise à jour)$/i,
  /^(?:(?:conexión|sesión|solicitud|pago|descarga|tarea|operación|transferencia|actualización) (?:disponible|perdid[oa]|rechazad[oa]|completad[oa]|cancelad[oa]|fallid[oa])|(?:datos|archivos) recibidos|copia de seguridad(?: automática)?)$/i,
  /^(?:(?:connessione|aggiornamento|attività|download|backup|operazione|richiesta|pagamento) (?:pers[oa]|completat[oa]|automatic[oa]|disponibile|annullat[oa]|fallit[oa]|rifiutat[oa])|dati ricevuti)$/i,
  /^(?:(?:acesso|pedido|pagamento|sessão|conexão|transferência|download|atualização|tarefa|operação) (?:negad[oa]|recusad[oa]|perdid[oa]|concluíd[oa]|expirad[oa]|disponível|cancelad[oa])|dados recebidos|cópia de segurança|arquivo não encontrado)$/i,
];

// The clock that identifies a chat speaker also precedes system events.
// Require the entire heading, including the colon before its details.
const HEADING =
  /^[ \t]*(?:\[?(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\]?[ \t]+)?(\p{L}[\p{L}\p{M}]{0,40}(?:[ \t]{1,6}[\p{L}\p{M}]{1,40}){1,4}):[ \t]+(?=\S)/dgmu;

const statusHeadings = (input: string) => {
  const ranges = [];
  for (const match of input.matchAll(HEADING)) {
    const value = match[1]!
      .normalize("NFC")
      .replace(/[ \t]+/g, " ")
      .toLowerCase();
    if (
      !STATUS.some((pattern) => pattern.test(value)) &&
      !PROGRESS.some((pattern) => pattern.test(value))
    )
      continue;
    ranges.push({ start: match.index, end: match.indices![1]![1] + 1, value });
  }
  return ranges;
};

// A status label can be a trading name repeated elsewhere with a
// legal suffix. Look for its words outside all recognized headings,
// independently of whether a detector covered the second occurrence.
const labelsWithoutOtherUses = (input: string, headings: ReturnType<typeof statusHeadings>) => {
  const labels = new Set(headings.map((heading) => heading.value));
  const starts = new Set(headings.map((heading) => heading.value.split(" ")[0]!));
  let position = 0;
  const rest = [];
  for (const heading of headings) {
    rest.push(input.slice(position, heading.start));
    position = heading.end;
  }
  rest.push(input.slice(position));
  const words =
    rest
      .join(" ")
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) ?? [];
  for (const [index, word] of words.entries()) {
    if (!starts.has(word)) continue;
    let phrase = word;
    for (let i = index + 1; i < words.length && i < index + 5; i++) {
      phrase += " " + words[i];
      labels.delete(phrase);
    }
  }
  return labels;
};

// Check sorted spans after repeats, including the visible text of styled logs.
export const filterStatusHeadings = (input: string, spans: Span[]) => {
  if (!spans.length || !input.includes(":")) return spans;
  const headings = statusHeadings(input);
  if (!headings.length) return spans;
  const labels = labelsWithoutOtherUses(input, headings);
  let index = 0;
  return spans.filter((span) => {
    if (
      span.validated ||
      (span.source !== "semantic" &&
        span.detector !== "speaker" &&
        span.detector !== "stated-person")
    )
      return true;
    while (index < headings.length && headings[index]!.end <= span.start) index++;
    const heading = headings[index];
    return (
      !heading || span.start < heading.start || span.end > heading.end || !labels.has(heading.value)
    );
  });
};
