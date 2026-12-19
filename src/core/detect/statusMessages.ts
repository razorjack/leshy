import { isKnownPerson } from "./names.ts";
import { LOG_TIME, LOG_LEVEL, isPersonalTurn } from "./logLine.ts";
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

// A lifecycle event needs both an operation and a result. A verb or
// a department name alone is too weak to overrule a possible speaker.
const EVENTS = [
  /^(?:connection|session|transfer|transaction|upload|download|import|export|backup|job|task|service|server|request|sync|update|installation|login|operation) (?:started|stopped|finished|ended|completed|established|closed|opened|reset|interrupted|refused|restored|aborted|timed out|paused|resumed|failed|succeeded)$/,
  /^(?:(?:file|message|data|request|response|packet) (?:sent|received|uploaded|downloaded|saved|deleted|created|not found)|(?:access|permission) (?:granted|revoked))$/,
  /^(?:(?:połączenie|sesja|zadanie|operacja|pobieranie|przesyłanie|logowanie|żądanie|aktualizacja) (?:nawiązan[ae]|zamknięt[ae]|rozpoczęt[ae]|zakończon[ae]|przerwan[ae]|utracon[ae]|nieudan[ae]|odrzucon[ae])|(?:rozpoczęto|zakończono|przerwano|wznowiono|anulowano) (?:pobieranie|wysyłanie|przesyłanie|operację|zadanie|aktualizację)|(?:odebrano|wysłano|utracono|zapisano) (?:dane|plik|wiadomość)|plik (?:wysłany|odebrany|zapisany))$/,
  /^(?:(?:verbindung|sitzung|sicherung|übertragung|vorgang|aufgabe|anmeldung|dienst|installation|download|upload|import|export|aktualisierung) (?:gestartet|gestoppt|beendet|unterbrochen|abgeschlossen|abgebrochen|hergestellt|geschlossen|getrennt|erstellt|verfügbar|fehlgeschlagen)|(?:datei|daten|nachricht|antwort) (?:hochgeladen|gesendet|empfangen|gespeichert|nicht gefunden))$/,
  /^(?:(?:connexion|session|sauvegarde|tâche|opération|transfert|téléchargement|installation|service|requête) (?:établi|fermé|ouvert|démarré|arrêté|terminé|interrompu|annulé|refusé|rejeté|échoué|expiré)e?|(?:message|fichier|données|réponse) (?:envoyé|reçu|enregistré|introuvable)e?s?)$/,
  /^(?:(?:conexión|sesión|transferencia|descarga|carga|servicio|tarea|operación|solicitud|instalación|actualización|inicio de sesión) (?:establecid|cerrad|iniciad|terminad|finalizad|interrumpid|cancelad|rechazad|fallid|expirad)[oa]|(?:archivo|mensaje|datos|respuesta) (?:enviad|recibid|guardad)[oa]s?)$/,
  /^(?:(?:connessione|sessione|trasferimento|download|upload|backup|accesso|servizio|attività|operazione|richiesta|installazione|aggiornamento) (?:stabilit|chius|avviat|terminat|interrott|annullat|rifiutat|fallit|scadut)[oa]|(?:file|messaggio|dati|risposta) (?:inviat|ricevut|salvat)[oai])$/,
  /^(?:(?:conexão|sessão|transferência|download|upload|backup|acesso|serviço|tarefa|operação|pedido|solicitação|instalação|atualização|pagamento) (?:estabelecid|encerrad|iniciad|terminad|finalizad|concluíd|interrompid|cancelad|recusad|rejeitad|expirad)[oa]|(?:arquivo|mensagem|dados|resposta) (?:enviad|recebid|salv)[oa]s?)$/,
];

const outcome = (text: string) => {
  const value = text
    .normalize("NFC")
    .replace(/[ \t]+/g, " ")
    .toLowerCase();
  if (
    STATUS.some((pattern) => pattern.test(value)) ||
    PROGRESS.some((pattern) => pattern.test(value)) ||
    EVENTS.some((pattern) => pattern.test(value))
  )
    return value;
};

// A speaker may also quote a complete event as the message. Keep
// ticket numbers, syntax and arbitrary text outside the event itself.
const WORDS = /\p{L}[\p{L}\p{M}]{0,40}(?:[ \t]{1,6}[\p{L}\p{M}]{1,40}){1,4}/u;
const HEADING = new RegExp(
  String.raw`^[ \t]*(${LOG_TIME}(?:${LOG_LEVEL.source})?)?(${WORDS.source}):[ \t]+(?=\S)`,
  "dgmu",
);
const BODY = new RegExp(String.raw`(${WORDS.source})([ \t]+#\d{1,10})?[ \t]*(?=\r|\n|$)`, "uy");
const RETRY = /(?:retry|attempt|backoff)(?=(?:[ \t]+\(attempt \d{1,3}\))?[ \t]*(?:\r|\n|$))/y;

// Require a unit that agrees with the label. An arbitrary number in a
// reply from "Max Power" is insufficient evidence of a measurement.
const MEASUREMENTS = [
  [/^(?:(?:max|min|peak|average) (?:power|watts)|power draw)$/, /^(?:[mkMG]?W|watts?)$/],
  [/^(?:max|min|average|peak) (?:speed|velocity)$/, /^(?:km\/h|mph|m\/s)$/],
  [/^(?:(?:max|min|average|peak) (?:rate|frequency)|sample rate)$/, /^(?:[kMG]?Hz|[kMG]?bps)$/],
  [/^(?:max|min|page|block|buffer|cache|window|file) (?:size|capacity)$/, /^[KMGT]?i?B$/],
  [/^(?:max|min|page|window|image) (?:size|height|width|length)$/, /^(?:px|mm|cm|m|in)$/],
  [/^(?:max|min|peak) (?:load|weight)$/, /^(?:g|kg|lbs?)$/],
  [/^(?:max|min|peak) volume$/, /^(?:dB|m?L)$/],
  [
    /^(?:(?:grace|retry|poll|timeout|retention) (?:period|time|interval)|(?:min|max|average) (?:age|time|duration|latency))$/,
    /^(?:ns|µs|ms|s|sec|min|h|hours?|days?)$/,
  ],
  [
    /^(?:(?:max|min|mark|market|unit|average|total) (?:price|cost)|bill (?:rate|amount))$/,
    /^(?:EUR|USD|GBP|PLN|CAD|CHF|AUD|JPY)(?:\/h)?$/,
  ],
] as const;
const READING = /[+-]?\d{1,9}(?:[.,]\d{1,6})?[ \t]{0,4}([A-Za-zµ/]{1,10})[ \t]*(?=\r|\n|$)/y;

const measurement = (heading: string, input: string, start: number) => {
  READING.lastIndex = start;
  const unit = READING.exec(input)?.[1];
  if (!unit) return;
  const value = heading.toLowerCase().replace(/[ \t]+/g, " ");
  if (MEASUREMENTS.some(([label, units]) => label.test(value) && units.test(unit))) return value;
};

export const statusHeadings = (input: string) => {
  const ranges = [];
  for (const match of input.matchAll(HEADING)) {
    const heading = match[2]!;
    const start = match.index + match[0].length;
    if (isPersonalTurn(input, heading, start)) continue;
    const value = outcome(heading) ?? (match[1] ? measurement(heading, input, start) : undefined);
    if (value) {
      RETRY.lastIndex = start;
      const end = RETRY.test(input) ? RETRY.lastIndex : match.indices![2]![1] + 1;
      ranges.push({ start: match.index, end, value });
      continue;
    }
    if (!isKnownPerson(heading)) continue;
    BODY.lastIndex = start;
    const body = BODY.exec(input);
    if (!body || (!match[1] && !body[2])) continue;
    const message = outcome(body[1]!);
    if (message) ranges.push({ start, end: start + body[1]!.length, value: message });
  }
  return ranges;
};
