const DATE = /\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])[T ]/;
const TIME = /(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:[.,]\d{1,9})?)?/;
const ZONE = /Z|[+-](?:0\d|1[0-4]):?[0-5]\d/;
const STAMP = String.raw`(?:${DATE.source})?${TIME.source}(?:${ZONE.source})?`;

export const LOG_TIME = String.raw`(?:\[${STAMP}\]|${STAMP})[ \t]+`;
export const LOG_LEVEL = /(?:TRACE|DEBUG|INFO|NOTICE|WARN|WARNING|ERROR|FATAL)[ \t]+/;

const WHOLE_STAMP = new RegExp(`^${STAMP}$`);

export const isLineTime = (input: string, start: number, text: string) =>
  (start === 0 || /[\r\n]/.test(input[start - 1]!)) &&
  WHOLE_STAMP.test(text) &&
  /[ \t]/.test(input[start + text.length] ?? "");
