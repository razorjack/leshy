import type { PrecisionCase } from "./precision.ts";

const vocabulary = {
  explore: [
    "Access denied|Request failed|Network error|Task completed|Connection lost|Download failed|Backup complete|Payment rejected|File not found|Session expired|Update available|Operation cancelled",
    "Odmowa dostępu|Błąd połączenia|Żądanie odrzucone|Zadanie zakończone|Utracono połączenie|Pobieranie zakończone|Kopia zapasowa|Płatność odrzucona|Nie znaleziono pliku|Sesja wygasła|Dostępna aktualizacja|Operacja anulowana",
    "Zugriff verweigert|Anfrage fehlgeschlagen|Verbindung verloren|Aufgabe abgeschlossen|Daten empfangen|Download fehlgeschlagen|Sicherung abgeschlossen|Zahlung abgelehnt|Datei nicht gefunden|Sitzung abgelaufen|Aktualisierung verfügbar|Vorgang abgebrochen",
    "Accès refusé|Requête invalide|Connexion perdue|Tâche terminée|Données reçues|Téléchargement échoué|Sauvegarde automatique|Paiement refusé|Fichier introuvable|Session expirée|Mise à jour|Opération annulée",
    "Acceso denegado|Solicitud rechazada|Conexión perdida|Tarea completada|Datos recibidos|Descarga fallida|Copia de seguridad|Pago rechazado|Archivo no encontrado|Sesión caducada|Actualización disponible|Operación cancelada",
    "Accesso negato|Richiesta rifiutata|Connessione persa|Attività completata|Dati ricevuti|Download fallito|Backup automatico|Pagamento rifiutato|File non trovato|Sessione scaduta|Aggiornamento disponibile|Operazione annullata",
    "Acesso negado|Pedido recusado|Conexão perdida|Tarefa concluída|Dados recebidos|Download concluído|Cópia de segurança|Pagamento recusado|Arquivo não encontrado|Sessão expirada|Atualização disponível|Operação cancelada",
  ],
  confirm: [
    "Permission denied|Operation failed|Connection error|Upload completed|Session lost|Export failed|Transfer complete|Request rejected|User not found|Authentication expired|Service unavailable|Download cancelled",
    "Brak uprawnień|Błąd sieci|Płatność oczekująca|Przesyłanie zakończone|Utracono dane|Wysyłanie zakończone|Automatyczna kopia zapasowa|Usługa niedostępna|Nie znaleziono strony|Sesja zakończona|Dostępna nowa wersja|Zadanie anulowane",
    "Anmeldung verweigert|Vorgang fehlgeschlagen|Sitzung beendet|Übertragung abgeschlossen|Nachricht empfangen|Upload fehlgeschlagen|Sicherung erstellt|Anfrage abgelehnt|Benutzer nicht gefunden|Anmeldung abgelaufen|Update verfügbar|Download abgebrochen",
    "Permission refusée|Connexion invalide|Session terminée|Transfert terminé|Message reçu|Échec du téléchargement|Sauvegarde terminée|Requête refusée|Utilisateur introuvable|Autorisation expirée|Service indisponible|Tâche annulée",
    "Permiso denegado|Pago fallido|Sesión perdida|Descarga completada|Mensaje recibido|Conexión fallida|Copia automática|Solicitud fallida|Usuario no encontrado|Sesión expirada|Servicio no disponible|Tarea cancelada",
    "Permesso negato|Pagamento fallito|Sessione terminata|Esportazione completata|Messaggio ricevuto|Connessione fallita|Salvataggio automatico|Operazione rifiutata|Utente non trovato|Autorizzazione scaduta|Servizio non disponibile|Attività annullata",
    "Permissão negada|Pagamento rejeitado|Sessão encerrada|Exportação concluída|Mensagem recebida|Falha de conexão|Backup automático|Solicitação recusada|Usuário não encontrado|Autorização expirada|Serviço indisponível|Tarefa cancelada",
  ],
};

const first = {
  explore: "Yara Emil Céline Kira Rafael Inés Mina Alex Zofia Noël Marek Mateo",
  confirm: "Anika Ian Lucía Andrea Miko Anne Ada Sara Renée Hugo Kai Raúl",
};

const last = {
  explore: "Stone Park Silva Münch Gaj Reyes Petit",
  confirm: "Fox West Oliveira König Lis Gómez Roche",
};

type Split = keyof typeof vocabulary;
type Prefix = "plain" | "minute" | "second" | "color";
const prefixes: Record<Split, Record<Prefix, string>> = {
  explore: { plain: "", minute: "08:33 ", second: "[09:17:26] ", color: "20:33:08 " },
  confirm: { plain: "", minute: "[17:55] ", second: "13:58:24 ", color: "[09:58:14] " },
};

const styled = (text: string, style: number) => {
  if (style === 0) return text;
  if (style === 1) return text.replaceAll(/(^| )\p{L}/gu, (part) => part.toUpperCase());
  return text.toUpperCase().normalize("NFD");
};

const group = (split: Split, locale: number, item: number, style: number) => {
  const phrase = vocabulary[split][locale]!.split("|")[item]!;
  const label = styled(phrase, style);
  const name = first[split].split(" ")[item] + " " + last[split].split(" ")[locale];
  const person = style === 2 ? name.toUpperCase().normalize("NFD") : name;
  const command = split === "explore" ? "retry" : "skipped";
  const counter = " #" + (1700 + locale * 100 + item * 5 + style);
  return [
    { head: label, body: command },
    { head: label, body: "attempt" + counter },
    { head: label, body: 'full_name="' + person + '"', value: person },
    { head: person, body: command + counter, value: person },
    { head: person, body: label + counter, value: person },
    { head: label, body: command, company: true },
  ];
};

const entries = (split: Split, indices: [number, number, number], prefix: Prefix) => {
  const time = prefixes[split][prefix];
  const rows: PrecisionCase[] = [];
  for (const [index, entry] of group(split, ...indices).entries()) {
    const color = prefix === "color";
    const left = time + (color ? "\x1b[33m" : "");
    const line = left + entry.head + (color ? "\x1b[0m" : "") + ": " + entry.body;
    const input = entry.company ? line + '\ncompany="' + entry.head + '"' : line;
    const id = [split, ...indices, index, prefix].join("/");
    const gold = [];
    if (entry.company) {
      for (const start of [left.length, input.lastIndexOf(entry.head)])
        gold.push({ start, end: start + entry.head.length, type: "org" });
    } else if (entry.value) {
      const start = input.indexOf(entry.value);
      gold.push({ start, end: start + entry.value.length, type: "person" });
    }
    const controls = [];
    if (!entry.company && entry.value !== entry.head)
      controls.push({ start: left.length, end: left.length + entry.head.length });
    rows.push({ id, input, format: prefix, gold, controls });
  }
  return rows;
};

export const clockCases = (split: Split, prefix?: Prefix) => {
  const cases: PrecisionCase[] = [];
  const clocks: Prefix[] = prefix ? [prefix] : ["plain", "minute", "second", "color"];
  for (const locale of vocabulary[split].keys())
    for (let item = 0; item < 12; item++)
      for (let style = 0; style < 3; style++)
        for (const clock of clocks) cases.push(...entries(split, [locale, item, style], clock));
  return cases;
};
