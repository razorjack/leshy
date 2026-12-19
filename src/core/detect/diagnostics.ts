import type { Range } from "./ranges.ts";

// Fixed protocol and tool output. Keep paths, connection targets, job
// arguments and error details outside these ranges.
const PROTOCOL = [
  /\bWebSocket(?= connection to ['"]wss?:\/\/| handshake:| connection failed\b)/gi,
  /\bHTTP\/[123](?:\.\d)?[ \t]+[1-5]\d\d\b/g,
  /\b(?:address already in use|connection (?:refused|reset by peer)|no route to host|network is unreachable)(?=[)\r\n.:,"]|\\[rn]|$)/gi,
  /\bDeadlock found when trying to get lock\b/gi,
  /\bAuthentication failed(?=: Permission denied \(publickey\b)/g,
];

const BUILD = [
  /\[(?:INFO|ERROR)\][ \t]+BUILD (?:SUCCESS|FAILURE)(?=[\r\n"]|\\[rn]|[ \t]+[|(]|$)/g,
  /\bPLAY RECAP(?=[ \t]+\*{3,})/g,
  /\b(?:Enqueued|Performing|Performed) (?:[A-Z]\w{0,63}::){0,6}[A-Z]\w{0,63}Job(?= \(Job ID: )/g,
  /(?:\b|(?<=\\n))(?:Running as SYSTEM|Finished: (?:SUCCESS|FAILURE|UNSTABLE|ABORTED|NOT_BUILT))(?=$|[\r\n"]|\\[rn]|[ \t]+[|(])/g,
  /\b(?:Warning|Normal)[ \t]+(?:FailedScheduling|Scheduled|FailedMount|Pulling|Pulled|Created|Started|BackOff|Unhealthy)(?=[ \t]+\d+[smhd]\b)/g,
  /(?:\b|(?<=\\n))(?:Changes (?:not staged for commit|to be committed)|Untracked files):/g,
];

// Trace operation names can also occur in serialized JSON strings.
const TRACE_METHOD =
  /\bname(?:\\?")?[ \t]*[:=][ \t]*\\?"HTTP (?:GET|HEAD|PUT|POST|DELETE|PATCH|OPTIONS)(?=\\?")/g;

const DIAGNOSTICS = [...PROTOCOL, ...BUILD, TRACE_METHOD];

export const diagnosticRanges = (input: string): Range[] =>
  DIAGNOSTICS.flatMap((pattern) =>
    Array.from(input.matchAll(pattern), (match) => ({
      start: match.index,
      end: match.index + match[0].length,
    })),
  );
