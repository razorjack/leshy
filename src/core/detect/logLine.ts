const DATE = /\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[T ]/;
const TIME = /(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:[.,]\d{1,9})?)?/;
const ZONE = /Z|[+-](?:0\d|1[0-4]):?[0-5]\d/;
const STAMP = String.raw`(?:${DATE.source})?${TIME.source}(?:${ZONE.source})?`;

export const LOG_TIME = String.raw`(?:\[${STAMP}\]|${STAMP})[ \t]+`;
export const LOG_LEVEL = /(?:TRACE|DEBUG|INFO|NOTICE|WARN|WARNING|ERROR|FATAL)[ \t]+/;

const PREFIX = new RegExp(String.raw`^[ \t]*${LOG_TIME}(?:${LOG_LEVEL.source})?$`);

export const isTimedHeading = (input: string, start: number, end: number) => {
  if (input[end] !== ":" || !/[ \t]/.test(input[end + 1] ?? "")) return false;
  const from = Math.max(0, start - 80);
  const before = input.slice(from, start);
  const line = Math.max(before.lastIndexOf("\n"), before.lastIndexOf("\r")) + 1;
  return (line > 0 || !from) && PREFIX.test(before.slice(line));
};

// First-person requests can identify a display name even when it
// consists of everyday words. Never look beyond the current line.
const FIRST_PERSON =
  /^[ \t]*(?:(?:I|we)(?:['’](?:m|ve|re|ll|d)\b|[ \t]+(?:am|are|have|had|can|can['’]t|cannot|need|want|would|did|do|tried|lost|got|see|sent|received|was|were)\b)|(?:can|could|would|will) you\b[^\r\n]{0,80}\b(?:me|us|my|our)\b|ich (?:habe|bin|kann|brauche)\b|(?:mam|potrzebuję|chciałbym|chciałabym|nie mogę) |(?:je (?:suis|voudrais|ne peux)|j['’]ai|necesito|no puedo|ho bisogno|non posso|preciso de|não consigo) )/iu;

// A bare "Agent:" reply also follows automated events. A greeting
// that addresses the first word of the heading gives stronger evidence.
const GREETING = new RegExp(
  String.raw`^[^\r\n]{1,256}\r?\n[ \t]*(?:${LOG_TIME})?(?:support|agent|operator|assistant|moderator):[ \t]+(?:hi|hey|hello|dear|hallo|hola|bonjour|ciao|hej|olá)[ ,\t]+([\p{L}\p{M}'’-]+)(?=[\s,.!?]|$)`,
  "iu",
);

export const isPersonalTurn = (input: string, heading: string, start: number) => {
  const message = input.slice(start, start + 512);
  if (FIRST_PERSON.test(message)) return true;
  const addressed = GREETING.exec(message)?.[1];
  if (!addressed) return false;
  const first = heading.split(/[ \t]/)[0]!;
  return first.normalize("NFC").toLowerCase() === addressed.normalize("NFC").toLowerCase();
};
