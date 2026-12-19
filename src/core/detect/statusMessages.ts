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
